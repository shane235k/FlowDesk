process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/flowdesk_test';
process.env.JWT_SECRET = 'flowdesk-test-secret-1234567890abcdef';
process.env.JWT_EXPIRES_IN = '24h';
process.env.CLIENT_URL = 'http://localhost:5173';

import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { default: User } = await import('../src/modules/users/user.model.js');
const { default: Workspace } = await import('../src/modules/workspaces/workspace.model.js');
const { default: WorkspaceMember } = await import(
  '../src/modules/memberships/workspaceMember.model.js'
);
const { default: Project } = await import('../src/modules/projects/project.model.js');
const { default: Task } = await import('../src/modules/tasks/task.model.js');
const { createTask } = await import('../src/modules/tasks/tasks.service.js');

let server;
let baseUrl;

async function api(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();
  return { status: res.status, data };
}

async function createUser(name, email) {
  const res = await api('/auth/register', {
    method: 'POST',
    body: { name, email, password: 'Password123!' },
  });
  return { user: res.data.data.user, token: res.data.data.token };
}

async function setupWorkspace() {
  const owner = await createUser('Owner', `owner-${Date.now()}-${Math.random()}@flowdesk.dev`);
  const pmUser = await createUser('PM', `pm-${Date.now()}-${Math.random()}@flowdesk.dev`);
  const member = await createUser('Member', `mem-${Date.now()}-${Math.random()}@flowdesk.dev`);
  const outsider = await createUser('Outsider', `out-${Date.now()}-${Math.random()}@flowdesk.dev`);

  const wsRes = await api('/workspaces', {
    method: 'POST',
    token: owner.token,
    body: { name: 'Engineering WS' },
  });
  const wsId = wsRes.data.data.workspace.id;

  await WorkspaceMember.create({ workspaceId: wsId, userId: pmUser.user.id, role: 'Member' });
  await WorkspaceMember.create({ workspaceId: wsId, userId: member.user.id, role: 'Member' });

  return { owner, pmUser, member, outsider, wsId };
}

describe('FlowDesk Block 3 — Projects & Tasks APIs', () => {
  before(async () => {
    await connectDB(process.env.MONGO_URI);
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Workspace.deleteMany({}),
      WorkspaceMember.deleteMany({}),
      Project.deleteMany({}),
      Task.deleteMany({}),
    ]);
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      Workspace.deleteMany({}),
      WorkspaceMember.deleteMany({}),
      Project.deleteMany({}),
      Task.deleteMany({}),
    ]);
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('1-3. Project creation by Owner with explicit manager, by eligible PM, and rejection without manager', async () => {
    const { owner, pmUser, member, wsId } = await setupWorkspace();

    // 3. Rejection when Owner omits managerId
    const noMgr = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: owner.token,
      body: { name: 'No Manager Project' },
    });
    assert.equal(noMgr.status, 400);

    // 3b. Rejection when ordinary Member (not yet managing any project) tries to create
    const memberCreate = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: member.token,
      body: { name: 'Unauthorized Project' },
    });
    assert.equal(memberCreate.status, 403);

    // 2. Owner creates project with explicit managerId (pmUser)
    const ownerCreate = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: owner.token,
      body: {
        name: 'Core Platform',
        key: 'CORE',
        managerId: pmUser.user.id,
        memberIds: [member.user.id],
      },
    });
    assert.equal(ownerCreate.status, 201);
    assert.equal(ownerCreate.data.data.project.managerId, pmUser.user.id);
    assert.ok(ownerCreate.data.data.project.memberIds.includes(pmUser.user.id));

    // 1. Eligible PM creates another project -> managerId auto-set to pmUser
    const pmCreate = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: pmUser.token,
      body: { name: 'PM Second Project', key: 'PMS' },
    });
    assert.equal(pmCreate.status, 201);
    assert.equal(pmCreate.data.data.project.managerId, pmUser.user.id);
  });

  it('4-7. Project listing access, detail retrieval, unauthorized modification, and cross-workspace rejection', async () => {
    const { owner, pmUser, member, outsider, wsId } = await setupWorkspace();

    // Project 1 includes member; Project 2 does not
    const p1 = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: owner.token,
      body: { name: 'Alpha', key: 'ALP', managerId: pmUser.user.id, memberIds: [member.user.id] },
    });
    const p2 = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: owner.token,
      body: { name: 'Secret Beta', key: 'BET', managerId: pmUser.user.id },
    });

    // 4. Member sees only Alpha
    const listMem = await api(`/workspaces/${wsId}/projects`, { token: member.token });
    assert.equal(listMem.status, 200);
    assert.equal(listMem.data.data.projects.length, 1);
    assert.equal(listMem.data.data.projects[0].id, p1.data.data.project.id);

    // 5. Member can view Alpha details, but not Secret Beta
    const det1 = await api(`/workspaces/${wsId}/projects/${p1.data.data.project.id}`, {
      token: member.token,
    });
    assert.equal(det1.status, 200);
    const det2 = await api(`/workspaces/${wsId}/projects/${p2.data.data.project.id}`, {
      token: member.token,
    });
    assert.equal(det2.status, 403);

    // 6. Member cannot modify Alpha
    const modMem = await api(`/workspaces/${wsId}/projects/${p1.data.data.project.id}`, {
      method: 'PATCH',
      token: member.token,
      body: { name: 'Hijacked' },
    });
    assert.equal(modMem.status, 403);

    // 7. Cross-workspace access rejected
    const wsOut = await api('/workspaces', {
      method: 'POST',
      token: outsider.token,
      body: { name: 'Outsider WS' },
    });
    const cross = await api(
      `/workspaces/${wsOut.data.data.workspace.id}/projects/${p1.data.data.project.id}`,
      { token: outsider.token }
    );
    assert.equal(cross.status, 404);
  });

  it('8-14. Project membership, non-workspace rejection, duplicates, manager replacement, status, and deletion', async () => {
    const { owner, pmUser, member, outsider, wsId } = await setupWorkspace();

    const pRes = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: owner.token,
      body: { name: 'Gamma', key: 'GAM', managerId: pmUser.user.id },
    });
    const pId = pRes.data.data.project.id;

    // 8. Add project member
    const addMem = await api(`/workspaces/${wsId}/projects/${pId}/members`, {
      method: 'POST',
      token: pmUser.token,
      body: { userId: member.user.id },
    });
    assert.equal(addMem.status, 200);

    // 9. Reject non-workspace member
    const addOut = await api(`/workspaces/${wsId}/projects/${pId}/members`, {
      method: 'POST',
      token: pmUser.token,
      body: { userId: outsider.user.id },
    });
    assert.equal(addOut.status, 400);

    // 10. Duplicate project member prevented
    const addDup = await api(`/workspaces/${wsId}/projects/${pId}/members`, {
      method: 'POST',
      token: pmUser.token,
      body: { userId: member.user.id },
    });
    assert.equal(addDup.status, 409);

    // 12. Prevent removing current manager
    const remMgr = await api(
      `/workspaces/${wsId}/projects/${pId}/members/${pmUser.user.id}`,
      { method: 'DELETE', token: owner.token }
    );
    assert.equal(remMgr.status, 400);

    // 11. Replace manager, then old manager can be removed
    const repMgr = await api(`/workspaces/${wsId}/projects/${pId}/manager`, {
      method: 'PATCH',
      token: owner.token,
      body: { managerId: member.user.id },
    });
    assert.equal(repMgr.status, 200);
    assert.equal(repMgr.data.data.project.managerId, member.user.id);

    // 13. Invalid project status rejected
    const badStatus = await api(`/workspaces/${wsId}/projects/${pId}`, {
      method: 'PATCH',
      token: owner.token,
      body: { status: 'InvalidStatus' },
    });
    assert.equal(badStatus.status, 400);

    // 14. Member (who is now manager) vs non-manager deletion
    const nonMgrDel = await api(`/workspaces/${wsId}/projects/${pId}`, {
      method: 'DELETE',
      token: pmUser.token,
    });
    assert.equal(nonMgrDel.status, 403);

    const ownerDel = await api(`/workspaces/${wsId}/projects/${pId}`, {
      method: 'DELETE',
      token: owner.token,
    });
    assert.equal(ownerDel.status, 200);
  });

  it('15-23. Task creation, atomic numbering, gaps, filtering, assignment, and cross-workspace isolation', async () => {
    const { owner, pmUser, member, outsider, wsId } = await setupWorkspace();

    const pRes = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: owner.token,
      body: { name: 'Delta', key: 'DLT', managerId: pmUser.user.id, memberIds: [member.user.id] },
    });
    const pId = pRes.data.data.project.id;

    // 15 & 16 & 21. Create tasks with atomic numbering and eligible assignee
    const t1 = await api(`/workspaces/${wsId}/projects/${pId}/tasks`, {
      method: 'POST',
      token: pmUser.token,
      body: {
        title: 'Build API',
        priority: 'High',
        assigneeId: member.user.id,
        labels: ['Backend', 'API'],
        checklist: [{ title: 'Write schema' }],
      },
    });
    assert.equal(t1.status, 201);
    assert.equal(t1.data.data.task.taskNumber, 1);
    assert.equal(t1.data.data.task.key, 'DLT-1');

    // 17. Simulate failed task creation after atomic increment -> gap is acceptable
    const projDoc = await Project.findById(pId);
    await assert.rejects(
      createTask(
        projDoc,
        true,
        pmUser.user.id,
        { title: 'Failed Task' },
        {
          createTask: async () => {
            throw new Error('Simulated DB insert failure');
          },
        }
      )
    );

    const t2 = await api(`/workspaces/${wsId}/projects/${pId}/tasks`, {
      method: 'POST',
      token: pmUser.token,
      body: { title: 'After Gap Task', priority: 'Low' },
    });
    assert.equal(t2.status, 201);
    assert.equal(t2.data.data.task.taskNumber, 3);
    assert.equal(t2.data.data.task.key, 'DLT-3');

    // 18. Listing & filtering
    const filtered = await api(
      `/workspaces/${wsId}/projects/${pId}/tasks?priority=High`,
      { token: member.token }
    );
    assert.equal(filtered.status, 200);
    assert.equal(filtered.data.data.tasks.length, 1);
    assert.equal(filtered.data.data.tasks[0].key, 'DLT-1');

    // 19. Detail retrieval
    const det = await api(`/workspaces/${wsId}/tasks/${t1.data.data.task.id}`, {
      token: member.token,
    });
    assert.equal(det.status, 200);

    // 20. Manager updates task
    const upd = await api(`/workspaces/${wsId}/tasks/${t1.data.data.task.id}`, {
      method: 'PATCH',
      token: pmUser.token,
      body: { title: 'Build Core API' },
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.data.data.task.title, 'Build Core API');

    // 22. Reject assignment to non-project member
    const badAssign = await api(`/workspaces/${wsId}/projects/${pId}/tasks`, {
      method: 'POST',
      token: pmUser.token,
      body: { title: 'Bad Assign', assigneeId: outsider.user.id },
    });
    assert.equal(badAssign.status, 400);

    // 23. Cross-workspace task access rejected
    const wsOut = await api('/workspaces', {
      method: 'POST',
      token: outsider.token,
      body: { name: 'Out WS' },
    });
    const crossTask = await api(
      `/workspaces/${wsOut.data.data.workspace.id}/tasks/${t1.data.data.task.id}`,
      { token: outsider.token }
    );
    assert.equal(crossTask.status, 404);
  });

  it('24-33. Member task restrictions, status transitions, Done restriction, checklists, deletion, mass-assignment, and date validation', async () => {
    const { owner, pmUser, member, wsId } = await setupWorkspace();

    const pRes = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: owner.token,
      body: { name: 'Epsilon', key: 'EPS', managerId: pmUser.user.id, memberIds: [member.user.id] },
    });
    const pId = pRes.data.data.project.id;

    // 24. Member cannot create tasks
    const memCreate = await api(`/workspaces/${wsId}/projects/${pId}/tasks`, {
      method: 'POST',
      token: member.token,
      body: { title: 'Member Task' },
    });
    assert.equal(memCreate.status, 403);

    const tRes = await api(`/workspaces/${wsId}/projects/${pId}/tasks`, {
      method: 'POST',
      token: pmUser.token,
      body: {
        title: 'Assigned Work',
        assigneeId: member.user.id,
        checklist: [{ title: 'Step 1', completed: false }],
      },
    });
    const taskId = tRes.data.data.task.id;
    const itemId = tRes.data.data.task.checklist[0].id;

    // 25. Member cannot modify protected fields
    const modProtected = await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'PATCH',
      token: member.token,
      body: { title: 'Hacked Title' },
    });
    assert.equal(modProtected.status, 403);

    // 32. Mass-assignment rejected (strict schema)
    const massAssign = await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'PATCH',
      token: member.token,
      body: { reporterId: member.user.id },
    });
    assert.equal(massAssign.status, 400);

    // 27. Member cannot skip status transitions (To Do -> In Review)
    const skipStatus = await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'PATCH',
      token: member.token,
      body: { status: 'In Review' },
    });
    assert.equal(skipStatus.status, 403);

    // 26. Member permitted transitions: To Do -> In Progress -> In Review -> In Progress
    const s1 = await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'PATCH',
      token: member.token,
      body: { status: 'In Progress' },
    });
    assert.equal(s1.status, 200);

    const s2 = await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'PATCH',
      token: member.token,
      body: { status: 'In Review' },
    });
    assert.equal(s2.status, 200);

    // 28. Member cannot mark task Done
    const memDone = await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'PATCH',
      token: member.token,
      body: { status: 'Done' },
    });
    assert.equal(memDone.status, 403);

    const s3 = await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'PATCH',
      token: member.token,
      body: { status: 'In Progress' },
    });
    assert.equal(s3.status, 200);

    // 29. PM can mark task Done
    const pmDone = await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'PATCH',
      token: pmUser.token,
      body: { status: 'Done' },
    });
    assert.equal(pmDone.status, 200);
    assert.equal(pmDone.data.data.task.status, 'Done');

    // 30. Checklist permission enforcement
    const checkOk = await api(`/workspaces/${wsId}/tasks/${taskId}/checklist/${itemId}`, {
      method: 'PATCH',
      token: member.token,
      body: { completed: true },
    });
    assert.equal(checkOk.status, 200);
    assert.equal(checkOk.data.data.task.checklist[0].completed, true);

    // 33. Invalid date range rejected
    const badDates = await api(`/workspaces/${wsId}/projects/${pId}/tasks`, {
      method: 'POST',
      token: pmUser.token,
      body: {
        title: 'Bad Dates',
        startDate: '2026-12-20',
        dueDate: '2026-12-10',
      },
    });
    assert.equal(badDates.status, 400);

    // 31. Member cannot delete task; PM can
    const memDel = await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'DELETE',
      token: member.token,
    });
    assert.equal(memDel.status, 403);

    const pmDel = await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'DELETE',
      token: pmUser.token,
    });
    assert.equal(pmDel.status, 200);
  });
});
