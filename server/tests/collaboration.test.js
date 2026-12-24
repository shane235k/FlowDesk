process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/flowdesk_test';
process.env.JWT_SECRET = 'flowdesk-test-secret-1234567890abcdef';
process.env.JWT_EXPIRES_IN = '24h';
process.env.CLIENT_URL = 'http://localhost:5173';

import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import { io as ioClient } from 'socket.io-client';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { initSocket } = await import('../src/realtime/socket.js');
const { default: User } = await import('../src/modules/users/user.model.js');
const { default: Workspace } = await import('../src/modules/workspaces/workspace.model.js');
const { default: WorkspaceMember } = await import(
  '../src/modules/memberships/workspaceMember.model.js'
);
const { default: Project } = await import('../src/modules/projects/project.model.js');
const { default: Task } = await import('../src/modules/tasks/task.model.js');
const { default: Comment } = await import('../src/modules/comments/comment.model.js');
const { default: ActivityLog } = await import('../src/modules/activity/activity.model.js');
const { default: Notification } = await import(
  '../src/modules/notifications/notification.model.js'
);
const { runDueDateCheck } = await import(
  '../src/modules/notifications/dueReminder.scheduler.js'
);

let httpServer;
let baseUrl;
let socketUrl;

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

function connectSocket(token) {
  return new Promise((resolve, reject) => {
    const client = ioClient(socketUrl, {
      auth: { token },
      reconnection: false,
      transports: ['websocket'],
    });
    client.on('connect', () => resolve(client));
    client.on('connect_error', (err) => reject(err));
  });
}

function emitWithAck(socket, event, payload) {
  return new Promise((resolve) => {
    socket.emit(event, payload, (res) => resolve(res));
  });
}

describe('FlowDesk Block 5 — Comments, Activity, Notifications & Socket.IO', () => {
  before(async () => {
    await connectDB(process.env.MONGO_URI);
    httpServer = http.createServer(app);
    initSocket(httpServer);
    await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
    const { port } = httpServer.address();
    baseUrl = `http://127.0.0.1:${port}/api/v1`;
    socketUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Workspace.deleteMany({}),
      WorkspaceMember.deleteMany({}),
      Project.deleteMany({}),
      Task.deleteMany({}),
      Comment.deleteMany({}),
      ActivityLog.deleteMany({}),
      Notification.deleteMany({}),
    ]);
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      Workspace.deleteMany({}),
      WorkspaceMember.deleteMany({}),
      Project.deleteMany({}),
      Task.deleteMany({}),
      Comment.deleteMany({}),
      ActivityLog.deleteMany({}),
      Notification.deleteMany({}),
    ]);
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }
    await disconnectDB();
  });

  async function seedProjectAndTask() {
    const owner = await createUser('Owner', `o-${Date.now()}-${Math.random()}@fd.dev`);
    const memberA = await createUser('MemberA', `ma-${Date.now()}-${Math.random()}@fd.dev`);
    const memberB = await createUser('MemberB', `mb-${Date.now()}-${Math.random()}@fd.dev`);
    const outsider = await createUser('Outsider', `out-${Date.now()}-${Math.random()}@fd.dev`);

    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Collab WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    const memADoc = await WorkspaceMember.create({
      workspaceId: wsId,
      userId: memberA.user.id,
      role: 'Member',
    });
    await WorkspaceMember.create({
      workspaceId: wsId,
      userId: memberB.user.id,
      role: 'Member',
    });

    const pRes = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: owner.token,
      body: {
        name: 'Collab Project',
        key: 'COL',
        managerId: owner.user.id,
        memberIds: [memberA.user.id],
      },
    });
    const projectId = pRes.data.data.project.id;

    const tRes = await api(`/workspaces/${wsId}/projects/${projectId}/tasks`, {
      method: 'POST',
      token: owner.token,
      body: { title: 'Collab Task', assigneeId: memberA.user.id },
    });
    const taskId = tRes.data.data.task.id;

    return { owner, memberA, memberB, outsider, wsId, projectId, taskId, memADoc };
  }

  it('1. Comments, mentions, deduplication, self-mention suppression, and moderation', async () => {
    const { owner, memberA, memberB, outsider, wsId, projectId, taskId } =
      await seedProjectAndTask();

    // Outsider cannot comment
    const unauth = await api(`/workspaces/${wsId}/tasks/${taskId}/comments`, {
      method: 'POST',
      token: outsider.token,
      body: { body: 'Sneaky comment' },
    });
    assert.equal(unauth.status, 403);

    // Owner comments, mentioning memberA twice, self once, and unauthorized memberB (not in project)
    const body = `Hello @[MemberA](${memberA.user.id}) @[MemberA](${memberA.user.id}) @[Owner](${owner.user.id}) @[MemberB](${memberB.user.id})`;
    const cRes = await api(`/workspaces/${wsId}/tasks/${taskId}/comments`, {
      method: 'POST',
      token: owner.token,
      body: { body },
    });
    assert.equal(cRes.status, 201);

    // Only eligible project member (memberA) and owner (if in project) validated; memberB is NOT in project
    const mentions = cRes.data.data.comment.mentions;
    assert.ok(mentions.includes(memberA.user.id));
    assert.equal(mentions.includes(memberB.user.id), false);

    // MemberA gets exactly 1 mention notification (deduplicated), owner gets 0 (self)
    const notifA = await api('/notifications', { token: memberA.token });
    const mentionNotifs = notifA.data.data.notifications.filter((n) => n.type === 'mention');
    assert.equal(mentionNotifs.length, 1);

    const notifOwner = await api('/notifications', { token: owner.token });
    assert.equal(
      notifOwner.data.data.notifications.some((n) => n.type === 'mention'),
      false
    );

    // List comments chronologically
    const listRes = await api(`/workspaces/${wsId}/tasks/${taskId}/comments`, {
      token: memberA.token,
    });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.data.data.comments.length, 1);

    // MemberA cannot edit Owner's comment
    const commentId = cRes.data.data.comment.id;
    const forbiddenEdit = await api(
      `/workspaces/${wsId}/tasks/${taskId}/comments/${commentId}`,
      { method: 'PATCH', token: memberA.token, body: { body: 'Edited' } }
    );
    assert.equal(forbiddenEdit.status, 403);

    // MemberA creates own comment -> edits it -> Owner moderates (deletes) it
    const ownRes = await api(`/workspaces/${wsId}/tasks/${taskId}/comments`, {
      method: 'POST',
      token: memberA.token,
      body: { body: 'My own comment' },
    });
    const ownId = ownRes.data.data.comment.id;

    const editOwn = await api(
      `/workspaces/${wsId}/tasks/${taskId}/comments/${ownId}`,
      { method: 'PATCH', token: memberA.token, body: { body: 'Updated own' } }
    );
    assert.equal(editOwn.status, 200);
    assert.ok(editOwn.data.data.comment.editedAt);

    const modDel = await api(
      `/workspaces/${wsId}/tasks/${taskId}/comments/${ownId}`,
      { method: 'DELETE', token: owner.token }
    );
    assert.equal(modDel.status, 200);
  });

  it('2. Activity logs record successful actions, skip failed ones, and enforce project visibility', async () => {
    const { owner, memberA, memberB, wsId, projectId, taskId } =
      await seedProjectAndTask();

    const beforeCount = await ActivityLog.countDocuments({ workspaceId: wsId });

    // Failed unauthorized task creation must NOT log activity
    const failCreate = await api(`/workspaces/${wsId}/projects/${projectId}/tasks`, {
      method: 'POST',
      token: memberA.token,
      body: { title: 'Forbidden task' },
    });
    assert.equal(failCreate.status, 403);

    const afterFailCount = await ActivityLog.countDocuments({ workspaceId: wsId });
    assert.equal(afterFailCount, beforeCount);

    // Task activity accessible to memberA, forbidden to memberB (not in project)
    const taskActA = await api(`/workspaces/${wsId}/tasks/${taskId}/activity`, {
      token: memberA.token,
    });
    assert.equal(taskActA.status, 200);
    assert.ok(taskActA.data.data.activities.length >= 1);

    const taskActB = await api(`/workspaces/${wsId}/tasks/${taskId}/activity`, {
      token: memberB.token,
    });
    assert.equal(taskActB.status, 403);

    // Workspace activity for memberB excludes private project Collab Project
    const wsActB = await api(`/workspaces/${wsId}/activity`, { token: memberB.token });
    assert.equal(wsActB.status, 200);
    assert.equal(
      wsActB.data.data.activities.some((a) => a.projectId === projectId),
      false
    );

    // Workspace activity for Owner includes everything with pagination
    const wsActOwner = await api(`/workspaces/${wsId}/activity?page=1&limit=5`, {
      token: owner.token,
    });
    assert.equal(wsActOwner.status, 200);
    assert.ok(wsActOwner.data.data.activities.length >= 1);
  });

  it('3. Notifications enforce recipient isolation, read state, and mark-all-read', async () => {
    const { owner, memberA, memberB, wsId } = await seedProjectAndTask();

    const listA = await api('/notifications', { token: memberA.token });
    assert.equal(listA.status, 200);
    assert.ok(listA.data.data.unreadCount >= 1);
    const notifId = listA.data.data.notifications[0].id;

    // MemberB cannot mark MemberA's notification read
    const crossRead = await api(`/notifications/${notifId}/read`, {
      method: 'PATCH',
      token: memberB.token,
    });
    assert.equal(crossRead.status, 404);

    // MemberA marks read
    const readRes = await api(`/notifications/${notifId}/read`, {
      method: 'PATCH',
      token: memberA.token,
    });
    assert.equal(readRes.status, 200);
    assert.equal(readRes.data.data.notification.isRead, true);

    // Mark all read
    const markAll = await api('/notifications/read-all', {
      method: 'PATCH',
      token: memberA.token,
      body: { workspaceId: wsId },
    });
    assert.equal(markAll.status, 200);

    const listAfter = await api('/notifications', { token: memberA.token });
    assert.equal(listAfter.data.data.unreadCount, 0);
    assert.ok(owner.user.id);
  });

  it('4. Socket.IO auth, room authorization, realtime delivery, and multi-socket eviction', async () => {
    const { owner, memberA, memberB, outsider, wsId, projectId, memADoc } =
      await seedProjectAndTask();

    // Reject missing/invalid/expired/revoked token
    await assert.rejects(connectSocket(''));
    await assert.rejects(connectSocket('invalid.jwt.token'));
    const expired = jwt.sign(
      { sub: owner.user.id, v: 0 },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '-1s' }
    );
    await assert.rejects(connectSocket(expired));

    const revoked = jwt.sign(
      { sub: owner.user.id, v: 99 },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '24h' }
    );
    await assert.rejects(connectSocket(revoked));

    // Connect two sockets (tabs) for memberA and one for outsider
    const sockA1 = await connectSocket(memberA.token);
    const sockA2 = await connectSocket(memberA.token);
    const sockOut = await connectSocket(outsider.token);
    const sockB = await connectSocket(memberB.token);

    try {
      // Unauthorized room joins rejected
      const outJoin = await emitWithAck(sockOut, 'workspace:join', { workspaceId: wsId });
      assert.equal(outJoin.ok, false);

      const bProjJoin = await emitWithAck(sockB, 'project:join', {
        workspaceId: wsId,
        projectId,
      });
      assert.equal(bProjJoin.ok, false);

      // Authorized joins succeed for both tabs of memberA
      const a1Join = await emitWithAck(sockA1, 'project:join', {
        workspaceId: wsId,
        projectId,
      });
      const a2Join = await emitWithAck(sockA2, 'project:join', {
        workspaceId: wsId,
        projectId,
      });
      assert.equal(a1Join.ok, true);
      assert.equal(a2Join.ok, true);

      // Listen for task:created on sockA1
      const receivedTaskPromise = new Promise((resolve) => {
        sockA1.once('task:created', (payload) => resolve(payload));
      });

      const createdTask = await api(`/workspaces/${wsId}/projects/${projectId}/tasks`, {
        method: 'POST',
        token: owner.token,
        body: { title: 'Realtime Task' },
      });
      assert.equal(createdTask.status, 201);

      const received = await receivedTaskPromise;
      assert.equal(received.task.id, createdTask.data.data.task.id);

      // Multi-socket eviction when memberA is removed from workspace
      const revoked1 = new Promise((resolve) => sockA1.once('membership:revoked', resolve));
      const revoked2 = new Promise((resolve) => sockA2.once('membership:revoked', resolve));

      const remRes = await api(`/workspaces/${wsId}/members/${memADoc._id}`, {
        method: 'DELETE',
        token: owner.token,
      });
      assert.equal(remRes.status, 200);

      await Promise.all([revoked1, revoked2]);

      // Neither socketA1 nor socketA2 should receive subsequent project task events
      let leaked = false;
      sockA1.on('task:created', () => {
        leaked = true;
      });
      sockA2.on('task:created', () => {
        leaked = true;
      });

      await api(`/workspaces/${wsId}/projects/${projectId}/tasks`, {
        method: 'POST',
        token: owner.token,
        body: { title: 'Post-eviction Task' },
      });

      await new Promise((r) => setTimeout(r, 150));
      assert.equal(leaked, false);
    } finally {
      sockA1.disconnect();
      sockA2.disconnect();
      sockOut.disconnect();
      sockB.disconnect();
    }
  });

  it('5. Failed DB writes emit no socket events, project member removal evicts socket, and reconnection works', async () => {
    const { owner, memberA, wsId, projectId } = await seedProjectAndTask();
    const sockA = await connectSocket(memberA.token);

    try {
      const joinRes = await emitWithAck(sockA, 'project:join', {
        workspaceId: wsId,
        projectId,
      });
      assert.equal(joinRes.ok, true);

      // Failed DB write (403) emits no task:created event
      let emittedOnFail = false;
      sockA.on('task:created', () => {
        emittedOnFail = true;
      });
      const failRes = await api(`/workspaces/${wsId}/projects/${projectId}/tasks`, {
        method: 'POST',
        token: memberA.token,
        body: { title: 'Should Fail' },
      });
      assert.equal(failRes.status, 403);
      await new Promise((r) => setTimeout(r, 80));
      assert.equal(emittedOnFail, false);

      // Project member removal evicts socket from project room
      const revokedProj = new Promise((resolve) =>
        sockA.once('project:access_revoked', resolve)
      );
      const remProj = await api(
        `/workspaces/${wsId}/projects/${projectId}/members/${memberA.user.id}`,
        { method: 'DELETE', token: owner.token }
      );
      assert.equal(remProj.status, 200);
      await revokedProj;

      let leakedAfterProjRemoval = false;
      sockA.on('task:created', () => {
        leakedAfterProjRemoval = true;
      });
      await api(`/workspaces/${wsId}/projects/${projectId}/tasks`, {
        method: 'POST',
        token: owner.token,
        body: { title: 'After Project Removal' },
      });
      await new Promise((r) => setTimeout(r, 100));
      assert.equal(leakedAfterProjRemoval, false);

      // Reconnection & re-join rejection after removal
      sockA.disconnect();
      const sockA2 = await connectSocket(memberA.token);
      try {
        const rejoinRes = await emitWithAck(sockA2, 'project:join', {
          workspaceId: wsId,
          projectId,
        });
        assert.equal(rejoinRes.ok, false);
      } finally {
        sockA2.disconnect();
      }
    } finally {
      sockA.disconnect();
    }
  });

  it('6. Historical activity survives task/project deletion and invitation revocation logs activity', async () => {
    const { owner, wsId, projectId, taskId } = await seedProjectAndTask();

    const invRes = await api(`/workspaces/${wsId}/invitations`, {
      method: 'POST',
      token: owner.token,
      body: { email: 'revokeact@fd.dev', role: 'Member' },
    });
    const invId = invRes.data.data.invitation.id;
    const revRes = await api(`/workspaces/${wsId}/invitations/${invId}`, {
      method: 'DELETE',
      token: owner.token,
    });
    assert.equal(revRes.status, 200);

    await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'DELETE',
      token: owner.token,
    });
    await api(`/workspaces/${wsId}/projects/${projectId}`, {
      method: 'DELETE',
      token: owner.token,
    });

    const actRes = await api(`/workspaces/${wsId}/activity?limit=50`, {
      token: owner.token,
    });
    assert.equal(actRes.status, 200);
    const actions = actRes.data.data.activities.map((a) => a.action);
    assert.ok(actions.includes('invitation.revoked'));
    assert.ok(actions.includes('task.created'));
    assert.ok(actions.includes('task.deleted'));
    assert.ok(actions.includes('project.created'));
    assert.ok(actions.includes('project.deleted'));
  });

  it('7. Scheduled due-date and overdue notifications deduplicate across repeated runs and skip Done/Archived', async () => {
    const { owner, memberA, wsId, projectId } = await seedProjectAndTask();
    const now = new Date('2026-12-23T12:00:00.000Z');

    // Due soon (in 6 hours)
    await api(`/workspaces/${wsId}/projects/${projectId}/tasks`, {
      method: 'POST',
      token: owner.token,
      body: {
        title: 'Due Soon Task',
        assigneeId: memberA.user.id,
        dueDate: new Date(now.getTime() + 6 * 3600 * 1000).toISOString(),
      },
    });

    // Overdue (yesterday)
    await api(`/workspaces/${wsId}/projects/${projectId}/tasks`, {
      method: 'POST',
      token: owner.token,
      body: {
        title: 'Overdue Task',
        assigneeId: memberA.user.id,
        dueDate: new Date(now.getTime() - 24 * 3600 * 1000).toISOString(),
      },
    });

    // Done task (should be skipped)
    await api(`/workspaces/${wsId}/projects/${projectId}/tasks`, {
      method: 'POST',
      token: owner.token,
      body: {
        title: 'Done Overdue Task',
        status: 'Done',
        assigneeId: memberA.user.id,
        dueDate: new Date(now.getTime() - 24 * 3600 * 1000).toISOString(),
      },
    });

    const firstRun = await runDueDateCheck(now);
    assert.equal(firstRun.created, 2);

    // Repeated run must create 0 duplicates
    const secondRun = await runDueDateCheck(now);
    assert.equal(secondRun.created, 0);

    const notifRes = await api('/notifications', { token: memberA.token });
    const types = notifRes.data.data.notifications.map((n) => n.type);
    assert.ok(types.includes('task_due_soon'));
    assert.ok(types.includes('task_overdue'));
  });
});
