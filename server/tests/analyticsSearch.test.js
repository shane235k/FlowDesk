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

describe('FlowDesk Block 6 — Dashboard, Analytics & Global Search', () => {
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

  async function seedAnalyticsFixture() {
    const owner = await createUser('Owner', `o6-${Date.now()}-${Math.random()}@fd.dev`);
    const member = await createUser('Member', `m6-${Date.now()}-${Math.random()}@fd.dev`);
    const outsider = await createUser('Outsider', `x6-${Date.now()}-${Math.random()}@fd.dev`);

    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Analytics WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    await WorkspaceMember.create({
      workspaceId: wsId,
      userId: member.user.id,
      role: 'Member',
    });

    // Active project accessible to member (4 tasks: 1 Done, 1 In Progress overdue, 1 In Review upcoming, 1 To Do)
    const p1Res = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: owner.token,
      body: {
        name: 'Visible Alpha',
        key: 'VAL',
        managerId: owner.user.id,
        memberIds: [member.user.id],
      },
    });
    const p1Id = p1Res.data.data.project.id;

    const now = Date.now();
    await api(`/workspaces/${wsId}/projects/${p1Id}/tasks`, {
      method: 'POST',
      token: owner.token,
      body: {
        title: 'Done Task',
        status: 'Done',
        priority: 'Low',
        assigneeId: member.user.id,
        dueDate: new Date(now - 48 * 3600 * 1000).toISOString(), // Done tasks are NOT overdue
      },
    });
    await api(`/workspaces/${wsId}/projects/${p1Id}/tasks`, {
      method: 'POST',
      token: owner.token,
      body: {
        title: 'Overdue Task',
        status: 'In Progress',
        priority: 'Highest',
        assigneeId: member.user.id,
        dueDate: new Date(now - 24 * 3600 * 1000).toISOString(),
      },
    });
    await api(`/workspaces/${wsId}/projects/${p1Id}/tasks`, {
      method: 'POST',
      token: owner.token,
      body: {
        title: 'Upcoming Task',
        status: 'In Review',
        priority: 'High',
        assigneeId: member.user.id,
        dueDate: new Date(now + 48 * 3600 * 1000).toISOString(),
      },
    });
    await api(`/workspaces/${wsId}/projects/${p1Id}/tasks`, {
      method: 'POST',
      token: owner.token,
      body: {
        title: 'Owner Task',
        status: 'To Do',
        priority: 'Medium',
        assigneeId: owner.user.id,
      },
    });

    // Private project NOT accessible to member
    const p2Res = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: owner.token,
      body: {
        name: 'Secret Beta',
        key: 'SEC',
        managerId: owner.user.id,
      },
    });
    const p2Id = p2Res.data.data.project.id;

    // Archived project with a task assigned to member (must be excluded from active metrics)
    const pArchRes = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: owner.token,
      body: {
        name: 'Archived Gamma',
        key: 'ARC',
        managerId: owner.user.id,
        memberIds: [member.user.id],
      },
    });
    const pArchId = pArchRes.data.data.project.id;
    await api(`/workspaces/${wsId}/projects/${pArchId}/tasks`, {
      method: 'POST',
      token: owner.token,
      body: { title: 'Archived Task', assigneeId: member.user.id },
    });
    await api(`/workspaces/${wsId}/projects/${pArchId}/archive`, {
      method: 'POST',
      token: owner.token,
    });

    return { owner, member, outsider, wsId, p1Id, p2Id, pArchId };
  }

  it('1. Personal dashboard returns accurate counts, overdue, upcoming, priority, and excludes archived projects', async () => {
    const { member, wsId } = await seedAnalyticsFixture();

    const res = await api(`/workspaces/${wsId}/analytics/dashboard`, {
      token: member.token,
    });
    assert.equal(res.status, 200);
    const d = res.data.data;

    // Member has 3 tasks in Visible Alpha (Done, In Progress, In Review); Archived Gamma task excluded
    assert.equal(d.summary.totalAssigned, 3);
    assert.equal(d.summary.inProgress, 1);
    assert.equal(d.summary.inReview, 1);
    assert.equal(d.summary.completed, 1);
    assert.equal(d.summary.overdue, 1);
    assert.equal(d.upcomingDeadlines.length, 1);
    assert.equal(d.overdueTasks.length, 1);
    assert.equal(d.priorityDistribution.Highest, 1);
    assert.equal(d.priorityDistribution.High, 1);
    assert.equal(d.priorityDistribution.Low, 1);
    assert.equal(d.recentProjects.length, 1);
    assert.equal(d.recentProjects[0].progress, 25); // 1 Done / 4 tasks in Visible Alpha
  });

  it('2. Workspace & Project analytics calculate progress, zero-task projects, workload, and enforce access rules', async () => {
    const { owner, member, wsId, p1Id, p2Id } = await seedAnalyticsFixture();

    // Owner sees all 3 workspace projects (2 active + 1 archived), 4 active tasks
    const ownerWs = await api(`/workspaces/${wsId}/analytics/workspace`, {
      token: owner.token,
    });
    assert.equal(ownerWs.status, 200);
    assert.equal(ownerWs.data.data.scope, 'workspace');
    assert.equal(ownerWs.data.data.totalProjects, 3);
    assert.equal(ownerWs.data.data.projectsByStatus.Archived, 1);
    assert.equal(ownerWs.data.data.totalActiveTasks, 4);
    assert.equal(ownerWs.data.data.completedTasks, 1);
    assert.equal(ownerWs.data.data.completionPercentage, 25);
    assert.equal(ownerWs.data.data.overdueTasks, 1);
    assert.equal(ownerWs.data.data.overduePercentage, 25);
    assert.equal(ownerWs.data.data.memberWorkload.length, 2);

    // Zero-task project (Secret Beta) has 0% progress
    const secProj = ownerWs.data.data.projectComparison.find(
      (p) => p.projectId === p2Id
    );
    assert.equal(secProj.totalTasks, 0);
    assert.equal(secProj.progress, 0);

    // Member workspace analytics excludes Secret Beta
    const memWs = await api(`/workspaces/${wsId}/analytics/workspace`, {
      token: member.token,
    });
    assert.equal(memWs.status, 200);
    assert.equal(memWs.data.data.scope, 'accessible_projects');
    assert.equal(
      memWs.data.data.projectComparison.some((p) => p.projectId === p2Id),
      false
    );

    // Member cannot access Secret Beta project analytics
    const forbiddenProj = await api(
      `/workspaces/${wsId}/analytics/projects/${p2Id}`,
      { token: member.token }
    );
    assert.equal(forbiddenProj.status, 403);

    // Member can access Visible Alpha project analytics
    const p1Analytics = await api(
      `/workspaces/${wsId}/analytics/projects/${p1Id}`,
      { token: member.token }
    );
    assert.equal(p1Analytics.status, 200);
    assert.equal(p1Analytics.data.data.completionPercentage, 25);
  });

  it('3. Global search respects workspace isolation, project access, and validates query input', async () => {
    const { owner, member, outsider, wsId } = await seedAnalyticsFixture();

    // Empty search rejected with 400
    const badSearch = await api(`/workspaces/${wsId}/search?q=`, {
      token: owner.token,
    });
    assert.equal(badSearch.status, 400);

    // Member searches "Beta" -> Secret Beta must NOT appear
    const memSearch = await api(`/workspaces/${wsId}/search?q=Beta`, {
      token: member.token,
    });
    assert.equal(memSearch.status, 200);
    assert.equal(memSearch.data.data.results.projects.length, 0);

    // Owner searches "Beta" -> Secret Beta appears
    const ownerSearch = await api(`/workspaces/${wsId}/search?q=Beta`, {
      token: owner.token,
    });
    assert.equal(ownerSearch.status, 200);
    assert.equal(ownerSearch.data.data.results.projects.length, 1);

    // Member searches "Overdue" -> finds task & member search works
    const taskSearch = await api(`/workspaces/${wsId}/search?q=Overdue&limit=5&page=1`, {
      token: member.token,
    });
    assert.equal(taskSearch.status, 200);
    assert.equal(taskSearch.data.data.results.tasks.length, 1);

    // Outsider cannot search this workspace
    const outSearch = await api(`/workspaces/${wsId}/search?q=Alpha`, {
      token: outsider.token,
    });
    assert.equal(outSearch.status, 403);
  });

  it('4. Search privacy hides non-shared member emails and supports description search', async () => {
    const { owner, member, wsId } = await seedAnalyticsFixture();
    const hiddenMember = await createUser('Hidden User', `hidden-${Date.now()}@fd.dev`);
    await WorkspaceMember.create({
      workspaceId: wsId,
      userId: hiddenMember.user.id,
      role: 'Member',
    });

    // Member cannot find hiddenMember (not in any shared project) and does not see Owner email
    const memUserSearch = await api(`/workspaces/${wsId}/search?q=Hidden`, {
      token: member.token,
    });
    assert.equal(memUserSearch.status, 200);
    assert.equal(memUserSearch.data.data.results.members.length, 0);

    const memOwnerSearch = await api(`/workspaces/${wsId}/search?q=Owner`, {
      token: member.token,
    });
    assert.equal(memOwnerSearch.status, 200);
    assert.equal(memOwnerSearch.data.data.results.members.length, 1);
    assert.equal(memOwnerSearch.data.data.results.members[0].email, undefined);

    // Owner CAN find hiddenMember with email
    const ownerUserSearch = await api(`/workspaces/${wsId}/search?q=Hidden`, {
      token: owner.token,
    });
    assert.equal(ownerUserSearch.status, 200);
    assert.equal(ownerUserSearch.data.data.results.members.length, 1);
    assert.ok(ownerUserSearch.data.data.results.members[0].email);
  });

  it('5. Settings profile, avatarUrl, timezone, emailNotifications persist and password change invalidates token', async () => {
    const user = await createUser('Settings User', `set-${Date.now()}@fd.dev`);

    const upd = await api('/users/me', {
      method: 'PATCH',
      token: user.token,
      body: {
        name: 'Updated Name',
        avatarUrl: 'https://example.com/avatar.png',
        preferences: { timezone: 'Asia/Kolkata', emailNotifications: false },
      },
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.data.data.user.name, 'Updated Name');
    assert.equal(upd.data.data.user.avatarUrl, 'https://example.com/avatar.png');
    assert.equal(upd.data.data.user.preferences.timezone, 'Asia/Kolkata');
    assert.equal(upd.data.data.user.preferences.emailNotifications, false);

    const pw = await api('/users/me/password', {
      method: 'PATCH',
      token: user.token,
      body: { currentPassword: 'Password123!', newPassword: 'NewPassword789!' },
    });
    assert.equal(pw.status, 200);

    const staleCheck = await api('/users/me', { token: user.token });
    assert.equal(staleCheck.status, 401);
  });
});
