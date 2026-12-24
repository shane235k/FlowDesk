process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/flowdesk_test';
process.env.JWT_SECRET = 'flowdesk-test-secret-1234567890abcdef';
process.env.JWT_EXPIRES_IN = '24h';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.UPLOAD_DIR = 'uploads_test';

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';

const { default: app } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { default: User } = await import('../src/modules/users/user.model.js');
const { default: Workspace } = await import('../src/modules/workspaces/workspace.model.js');
const { default: WorkspaceMember } = await import(
  '../src/modules/memberships/workspaceMember.model.js'
);
const { default: Invitation } = await import('../src/modules/invitations/invitation.model.js');
const { default: Project } = await import('../src/modules/projects/project.model.js');
const { default: Task } = await import('../src/modules/tasks/task.model.js');
const { default: Comment } = await import('../src/modules/comments/comment.model.js');
const { default: ActivityLog } = await import('../src/modules/activity/activity.model.js');
const { default: Notification } = await import(
  '../src/modules/notifications/notification.model.js'
);
const { default: Attachment } = await import(
  '../src/modules/attachments/attachment.model.js'
);
const { createTaskAttachment } = await import(
  '../src/modules/attachments/attachments.service.js'
);
const { createInvitation } = await import('../src/modules/invitations/invitations.service.js');
const { default: env } = await import('../src/config/env.js');

let server;
let baseUrl;
const uploadTestRoot = path.resolve(process.cwd(), 'uploads_test');

async function api(urlPath, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json();
  return { status: res.status, data };
}

async function uploadFileApi(urlPath, { token, filename, mimeType, content }) {
  const form = new FormData();
  const blob = new Blob([content], { type: mimeType });
  form.append('file', blob, filename);

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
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

describe('FlowDesk Block 7 — Attachments, Security & End-to-End Integration', () => {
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
      Invitation.deleteMany({}),
      Project.deleteMany({}),
      Task.deleteMany({}),
      Comment.deleteMany({}),
      ActivityLog.deleteMany({}),
      Notification.deleteMany({}),
      Attachment.deleteMany({}),
    ]);
    await fs.rm(uploadTestRoot, { recursive: true, force: true });
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      Workspace.deleteMany({}),
      WorkspaceMember.deleteMany({}),
      Invitation.deleteMany({}),
      Project.deleteMany({}),
      Task.deleteMany({}),
      Comment.deleteMany({}),
      ActivityLog.deleteMany({}),
      Notification.deleteMany({}),
      Attachment.deleteMany({}),
    ]);
    await fs.rm(uploadTestRoot, { recursive: true, force: true });
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('1. End-to-end FlowDesk workflow from registration through attachments', async () => {
    // 1. Register Owner, Member, Outsider
    const owner = await createUser('E2E Owner', 'e2e-owner@fd.dev');
    const member = await createUser('E2E Member', 'e2e-member@fd.dev');
    const outsider = await createUser('E2E Outsider', 'e2e-out@fd.dev');

    // 2. Create workspace
    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'E2E Workspace' },
    });
    assert.equal(wsRes.status, 201);
    const wsId = wsRes.data.data.workspace.id;

    // 3. Invite & accept member
    const wsDoc = await Workspace.findById(wsId);
    let inviteLink = '';
    const origEnv = env.NODE_ENV;
    env.NODE_ENV = 'development';
    try {
      await createInvitation(
        wsDoc,
        owner.user.id,
        { email: 'e2e-member@fd.dev', role: 'Member' },
        (msg) => {
          inviteLink = msg;
        }
      );
    } finally {
      env.NODE_ENV = origEnv;
    }
    const rawInviteToken = inviteLink.split('?token=')[1].trim();
    const acceptRes = await api('/invitations/accept', {
      method: 'POST',
      token: member.token,
      body: { token: rawInviteToken },
    });
    assert.equal(acceptRes.status, 200);

    // 4 & 5. Create project & add member
    const projRes = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: owner.token,
      body: { name: 'E2E Project', key: 'E2E', managerId: owner.user.id },
    });
    assert.equal(projRes.status, 201);
    const projectId = projRes.data.data.project.id;

    const addMem = await api(`/workspaces/${wsId}/projects/${projectId}/members`, {
      method: 'POST',
      token: owner.token,
      body: { userId: member.user.id },
    });
    assert.equal(addMem.status, 200);

    // 6 & 7. Create task & verify member status transition
    const taskRes = await api(`/workspaces/${wsId}/projects/${projectId}/tasks`, {
      method: 'POST',
      token: owner.token,
      body: { title: 'E2E Task', assigneeId: member.user.id },
    });
    assert.equal(taskRes.status, 201);
    const taskId = taskRes.data.data.task.id;

    const moveRes = await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'PATCH',
      token: member.token,
      body: { status: 'In Progress' },
    });
    assert.equal(moveRes.status, 200);

    const doneBlocked = await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'PATCH',
      token: member.token,
      body: { status: 'Done' },
    });
    assert.equal(doneBlocked.status, 403);

    // 8 & 9. Comment with mention -> activity & notification persisted
    const commRes = await api(`/workspaces/${wsId}/tasks/${taskId}/comments`, {
      method: 'POST',
      token: owner.token,
      body: { body: `Please review @[E2E Member](${member.user.id})` },
    });
    assert.equal(commRes.status, 201);

    const notifRes = await api('/notifications', { token: member.token });
    assert.ok(notifRes.data.data.notifications.some((n) => n.type === 'mention'));

    // 11 & 12. Dashboard, Analytics & Search
    const dashRes = await api(`/workspaces/${wsId}/analytics/dashboard`, {
      token: member.token,
    });
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.data.data.summary.inProgress, 1);

    const searchRes = await api(`/workspaces/${wsId}/search?q=E2E`, {
      token: member.token,
    });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.data.data.results.tasks.length, 1);

    // 13. Upload, list, download, and delete task attachment
    const upRes = await uploadFileApi(
      `/workspaces/${wsId}/tasks/${taskId}/attachments`,
      {
        token: member.token,
        filename: 'notes.txt',
        mimeType: 'text/plain',
        content: 'FlowDesk attachment content',
      }
    );
    assert.equal(upRes.status, 201);
    const attId = upRes.data.data.attachment.id;
    assert.equal(upRes.data.data.attachment.storageName, undefined);

    const dlRes = await fetch(
      `${baseUrl}/workspaces/${wsId}/tasks/${taskId}/attachments/${attId}/download`,
      { headers: { Authorization: `Bearer ${owner.token}` } }
    );
    assert.equal(dlRes.status, 200);
    assert.equal(await dlRes.text(), 'FlowDesk attachment content');

    // Outsider cannot download
    const outDl = await fetch(
      `${baseUrl}/workspaces/${wsId}/tasks/${taskId}/attachments/${attId}/download`,
      { headers: { Authorization: `Bearer ${outsider.token}` } }
    );
    assert.equal(outDl.status, 403);

    const delRes = await api(
      `/workspaces/${wsId}/tasks/${taskId}/attachments/${attId}`,
      { method: 'DELETE', token: member.token }
    );
    assert.equal(delRes.status, 200);
  });

  it('2. Attachment security: MIME/signature validation, size limit, DB failure cleanup, and task deletion cleanup', async () => {
    const owner = await createUser('Sec Owner', 'sec-o@fd.dev');
    const unassignedMem = await createUser('Unassigned', 'sec-u@fd.dev');

    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Sec WS' },
    });
    const wsId = wsRes.data.data.workspace.id;
    await WorkspaceMember.create({
      workspaceId: wsId,
      userId: unassignedMem.user.id,
      role: 'Member',
    });

    const pRes = await api(`/workspaces/${wsId}/projects`, {
      method: 'POST',
      token: owner.token,
      body: {
        name: 'Sec Proj',
        key: 'SEC',
        managerId: owner.user.id,
        memberIds: [unassignedMem.user.id],
      },
    });
    const projectId = pRes.data.data.project.id;

    const tRes = await api(`/workspaces/${wsId}/projects/${projectId}/tasks`, {
      method: 'POST',
      token: owner.token,
      body: { title: 'Sec Task' },
    });
    const taskId = tRes.data.data.task.id;

    // Disallowed file extension/MIME
    const badMime = await uploadFileApi(
      `/workspaces/${wsId}/tasks/${taskId}/attachments`,
      {
        token: owner.token,
        filename: 'malware.exe',
        mimeType: 'application/x-msdownload',
        content: 'MZ...',
      }
    );
    assert.equal(badMime.status, 400);

    // Spoofed PDF (invalid magic bytes)
    const spoofedPdf = await uploadFileApi(
      `/workspaces/${wsId}/tasks/${taskId}/attachments`,
      {
        token: owner.token,
        filename: 'fake.pdf',
        mimeType: 'application/pdf',
        content: 'not a real pdf header',
      }
    );
    assert.equal(spoofedPdf.status, 400);

    // Oversized file (> 5MB)
    const tooBig = await uploadFileApi(
      `/workspaces/${wsId}/tasks/${taskId}/attachments`,
      {
        token: owner.token,
        filename: 'big.txt',
        mimeType: 'text/plain',
        content: Buffer.alloc(5 * 1024 * 1024 + 64, 'a'),
      }
    );
    assert.equal(tooBig.status, 400);

    // Unassigned member cannot upload
    const unauthUp = await uploadFileApi(
      `/workspaces/${wsId}/tasks/${taskId}/attachments`,
      {
        token: unassignedMem.token,
        filename: 'note.txt',
        mimeType: 'text/plain',
        content: 'unauthorized',
      }
    );
    assert.equal(unauthUp.status, 403);

    // DB failure cleans up uploaded file on disk
    const tempDir = path.resolve(uploadTestRoot, wsId);
    await fs.mkdir(tempDir, { recursive: true });
    const tempFile = path.resolve(tempDir, `${crypto.randomUUID()}.txt`);
    await fs.writeFile(tempFile, 'cleanup test');

    const taskDoc = await Task.findById(taskId);
    const projDoc = await Project.findById(projectId);
    const ownerDoc = await User.findById(owner.user.id);

    await assert.rejects(
      createTaskAttachment(
        taskDoc,
        projDoc,
        true,
        ownerDoc,
        {
          path: tempFile,
          filename: path.basename(tempFile),
          originalname: 'cleanup.txt',
          mimetype: 'text/plain',
          size: 12,
        },
        {
          createAttachment: async () => {
            throw new Error('Simulated DB error');
          },
        }
      )
    );
    await assert.rejects(fs.access(tempFile));

    // Task deletion removes physical attachment file from disk
    const validUp = await uploadFileApi(
      `/workspaces/${wsId}/tasks/${taskId}/attachments`,
      {
        token: owner.token,
        filename: 'doc.pdf',
        mimeType: 'application/pdf',
        content: '%PDF-1.4\n%test',
      }
    );
    assert.equal(validUp.status, 201);
    const attRecord = await Attachment.findById(validUp.data.data.attachment.id).select(
      '+storageName'
    );
    const storedPath = path.resolve(uploadTestRoot, wsId, attRecord.storageName);
    await fs.access(storedPath); // exists before delete

    const delTask = await api(`/workspaces/${wsId}/tasks/${taskId}`, {
      method: 'DELETE',
      token: owner.token,
    });
    assert.equal(delTask.status, 200);
    await assert.rejects(fs.access(storedPath)); // removed after task delete
  });
});
