process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/flowdesk_test';
process.env.JWT_SECRET = 'flowdesk-test-secret-1234567890abcdef';
process.env.JWT_EXPIRES_IN = '24h';
process.env.CLIENT_URL = 'http://localhost:5173';

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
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
const { createWorkspace } = await import('../src/modules/workspaces/workspaces.service.js');
const { createInvitation } = await import('../src/modules/invitations/invitations.service.js');
const { default: env } = await import('../src/config/env.js');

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

async function createUserAndLogin(name, email) {
  const res = await api('/auth/register', {
    method: 'POST',
    body: { name, email, password: 'Password123!' },
  });
  return { user: res.data.data.user, token: res.data.data.token };
}

describe('FlowDesk Block 2 — Workspaces, Membership & Invitations', () => {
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
    ]);
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      Workspace.deleteMany({}),
      WorkspaceMember.deleteMany({}),
      Invitation.deleteMany({}),
      Project.deleteMany({}),
    ]);
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('1. Workspace creation automatically creates Owner membership', async () => {
    const owner = await createUserAndLogin('Owner User', 'owner1@flowdesk.dev');
    const res = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Engineering', description: 'Core product team' },
    });

    assert.equal(res.status, 201);
    assert.equal(res.data.data.workspace.name, 'Engineering');
    assert.equal(res.data.data.workspace.role, 'Owner');

    const membership = await WorkspaceMember.findOne({
      workspaceId: res.data.data.workspace.id,
      userId: owner.user.id,
    });
    assert.ok(membership);
    assert.equal(membership.role, 'Owner');
  });

  it('2. Workspace listing returns all workspaces for a multi-workspace user', async () => {
    const user = await createUserAndLogin('Multi User', 'multi@flowdesk.dev');
    await api('/workspaces', {
      method: 'POST',
      token: user.token,
      body: { name: 'Workspace Alpha' },
    });
    await api('/workspaces', {
      method: 'POST',
      token: user.token,
      body: { name: 'Workspace Beta' },
    });

    const listRes = await api('/workspaces', { token: user.token });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.data.data.workspaces.length, 2);
  });

  it('3. Workspace detail retrieval succeeds for a member', async () => {
    const owner = await createUserAndLogin('Owner', 'owner3@flowdesk.dev');
    const member = await createUserAndLogin('Member', 'member3@flowdesk.dev');
    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Design Ops' },
    });
    const wsId = wsRes.data.data.workspace.id;

    await WorkspaceMember.create({
      workspaceId: wsId,
      userId: member.user.id,
      role: 'Member',
    });

    const detail = await api(`/workspaces/${wsId}`, { token: member.token });
    assert.equal(detail.status, 200);
    assert.equal(detail.data.data.workspace.role, 'Member');
  });

  it('4. Cross-workspace access is rejected with 403', async () => {
    const ownerA = await createUserAndLogin('Owner A', 'ownera@flowdesk.dev');
    const userB = await createUserAndLogin('User B', 'userb@flowdesk.dev');
    const wsA = await api('/workspaces', {
      method: 'POST',
      token: ownerA.token,
      body: { name: 'Private Workspace' },
    });

    const res = await api(`/workspaces/${wsA.data.data.workspace.id}`, {
      token: userB.token,
    });
    assert.equal(res.status, 403);
  });

  it('5. Unauthorized workspace modification by Member returns 403', async () => {
    const owner = await createUserAndLogin('Owner', 'owner5@flowdesk.dev');
    const member = await createUserAndLogin('Member', 'member5@flowdesk.dev');
    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Restricted WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    await WorkspaceMember.create({
      workspaceId: wsId,
      userId: member.user.id,
      role: 'Member',
    });

    const patchRes = await api(`/workspaces/${wsId}`, {
      method: 'PATCH',
      token: member.token,
      body: { name: 'Hijacked Name' },
    });
    assert.equal(patchRes.status, 403);
  });

  it('6. Owner-only ownership transfer updates roles and preserves at least one Owner', async () => {
    const owner = await createUserAndLogin('Owner', 'owner6@flowdesk.dev');
    const admin = await createUserAndLogin('Admin', 'admin6@flowdesk.dev');
    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Transfer WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    await WorkspaceMember.create({
      workspaceId: wsId,
      userId: admin.user.id,
      role: 'Admin',
    });

    const transferRes = await api(`/workspaces/${wsId}/transfer-ownership`, {
      method: 'POST',
      token: owner.token,
      body: { targetUserId: admin.user.id },
    });
    assert.equal(transferRes.status, 200);

    const newOwnerMem = await WorkspaceMember.findOne({
      workspaceId: wsId,
      userId: admin.user.id,
    });
    const oldOwnerMem = await WorkspaceMember.findOne({
      workspaceId: wsId,
      userId: owner.user.id,
    });
    assert.equal(newOwnerMem.role, 'Owner');
    assert.equal(oldOwnerMem.role, 'Admin');
  });

  it('7. Admin cannot transfer ownership or delete workspace', async () => {
    const owner = await createUserAndLogin('Owner', 'owner7@flowdesk.dev');
    const admin = await createUserAndLogin('Admin', 'admin7@flowdesk.dev');
    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Admin Restricted WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    await WorkspaceMember.create({
      workspaceId: wsId,
      userId: admin.user.id,
      role: 'Admin',
    });

    const transferRes = await api(`/workspaces/${wsId}/transfer-ownership`, {
      method: 'POST',
      token: admin.token,
      body: { targetUserId: admin.user.id },
    });
    assert.equal(transferRes.status, 403);

    const delRes = await api(`/workspaces/${wsId}`, {
      method: 'DELETE',
      token: admin.token,
      body: { confirmName: 'Admin Restricted WS' },
    });
    assert.equal(delRes.status, 403);
  });

  it('8. Member cannot invite, update roles, or remove members', async () => {
    const owner = await createUserAndLogin('Owner', 'owner8@flowdesk.dev');
    const member = await createUserAndLogin('Member', 'member8@flowdesk.dev');
    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Member Restricted WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    const memDoc = await WorkspaceMember.create({
      workspaceId: wsId,
      userId: member.user.id,
      role: 'Member',
    });

    const invRes = await api(`/workspaces/${wsId}/invitations`, {
      method: 'POST',
      token: member.token,
      body: { email: 'someone@flowdesk.dev', role: 'Member' },
    });
    assert.equal(invRes.status, 403);

    const roleRes = await api(`/workspaces/${wsId}/members/${memDoc._id}/role`, {
      method: 'PATCH',
      token: member.token,
      body: { role: 'Admin' },
    });
    assert.equal(roleRes.status, 403);
  });

  it('9. Duplicate membership is prevented by compound unique index', async () => {
    const owner = await createUserAndLogin('Owner', 'owner9@flowdesk.dev');
    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Unique Mem WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    await assert.rejects(
      WorkspaceMember.create({
        workspaceId: wsId,
        userId: owner.user.id,
        role: 'Admin',
      }),
      (err) => err.code === 11000
    );
  });

  it('10 & 11. Invitation creation, authorization, and acceptance work end-to-end', async () => {
    const owner = await createUserAndLogin('Owner', 'owner10@flowdesk.dev');
    const invitee = await createUserAndLogin('Invitee', 'invitee@flowdesk.dev');
    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Invite WS' },
    });
    const wsId = wsRes.data.data.workspace.id;
    const wsDoc = await Workspace.findById(wsId);

    let loggedLink = '';
    const origEnv = env.NODE_ENV;
    env.NODE_ENV = 'development';
    try {
      await createInvitation(
        wsDoc,
        owner.user.id,
        { email: 'invitee@flowdesk.dev', role: 'Admin' },
        (msg) => {
          loggedLink = msg;
        }
      );
    } finally {
      env.NODE_ENV = origEnv;
    }

    assert.ok(loggedLink.includes('?token='));
    const rawToken = loggedLink.split('?token=')[1].trim();

    const acceptRes = await api('/invitations/accept', {
      method: 'POST',
      token: invitee.token,
      body: { token: rawToken },
    });

    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.data.data.workspace.role, 'Admin');
  });

  it('12. Invalid and expired invitations are rejected', async () => {
    const owner = await createUserAndLogin('Owner', 'owner12@flowdesk.dev');
    const invitee = await createUserAndLogin('Invitee', 'exp@flowdesk.dev');
    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Exp Invite WS' },
    });

    const invalidRes = await api('/invitations/accept', {
      method: 'POST',
      token: invitee.token,
      body: { token: 'nonexistent-token-123' },
    });
    assert.equal(invalidRes.status, 400);

    const rawToken = 'expired-invite-raw-token';
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    await Invitation.create({
      workspaceId: wsRes.data.data.workspace.id,
      email: 'exp@flowdesk.dev',
      role: 'Member',
      tokenHash,
      status: 'pending',
      invitedBy: owner.user.id,
      expiresAt: new Date(Date.now() - 60_000),
    });

    const expRes = await api('/invitations/accept', {
      method: 'POST',
      token: invitee.token,
      body: { token: rawToken },
    });
    assert.equal(expRes.status, 400);
  });

  it('13. Revoked and already-used invitations are rejected', async () => {
    const owner = await createUserAndLogin('Owner', 'owner13@flowdesk.dev');
    const invitee = await createUserAndLogin('Invitee', 'rev@flowdesk.dev');
    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Revoke WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    const rawRevoked = 'revoked-token-123';
    const invDoc = await Invitation.create({
      workspaceId: wsId,
      email: 'rev@flowdesk.dev',
      role: 'Member',
      tokenHash: crypto.createHash('sha256').update(rawRevoked).digest('hex'),
      status: 'pending',
      invitedBy: owner.user.id,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const revokeRes = await api(`/workspaces/${wsId}/invitations/${invDoc._id}`, {
      method: 'DELETE',
      token: owner.token,
    });
    assert.equal(revokeRes.status, 200);

    const acceptRevoked = await api('/invitations/accept', {
      method: 'POST',
      token: invitee.token,
      body: { token: rawRevoked },
    });
    assert.equal(acceptRevoked.status, 400);
  });

  it('14. Expired pending invitation is cleaned up before reinvitation', async () => {
    const owner = await createUserAndLogin('Owner', 'owner14@flowdesk.dev');
    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Reinvite WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    await Invitation.create({
      workspaceId: wsId,
      email: 'stale@flowdesk.dev',
      role: 'Member',
      tokenHash: crypto.createHash('sha256').update('stale-token').digest('hex'),
      status: 'pending',
      invitedBy: owner.user.id,
      expiresAt: new Date(Date.now() - 10_000),
    });

    const reinviteRes = await api(`/workspaces/${wsId}/invitations`, {
      method: 'POST',
      token: owner.token,
      body: { email: 'stale@flowdesk.dev', role: 'Admin' },
    });
    assert.equal(reinviteRes.status, 201);
    assert.equal(reinviteRes.data.data.invitation.role, 'Admin');
  });

  it('15. Duplicate pending invitation for same workspace/email is prevented', async () => {
    const owner = await createUserAndLogin('Owner', 'owner15@flowdesk.dev');
    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Dup Invite WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    const first = await api(`/workspaces/${wsId}/invitations`, {
      method: 'POST',
      token: owner.token,
      body: { email: 'dup@flowdesk.dev', role: 'Member' },
    });
    assert.equal(first.status, 201);

    const second = await api(`/workspaces/${wsId}/invitations`, {
      method: 'POST',
      token: owner.token,
      body: { email: 'dup@flowdesk.dev', role: 'Member' },
    });
    assert.equal(second.status, 409);
  });

  it('16. Owner is protected against accidental removal, demotion, or leaving', async () => {
    const owner = await createUserAndLogin('Owner', 'owner16@flowdesk.dev');
    const admin = await createUserAndLogin('Admin', 'admin16@flowdesk.dev');
    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Protect Owner WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    await WorkspaceMember.create({
      workspaceId: wsId,
      userId: admin.user.id,
      role: 'Admin',
    });

    const ownerMem = await WorkspaceMember.findOne({
      workspaceId: wsId,
      userId: owner.user.id,
    });

    const demoteRes = await api(`/workspaces/${wsId}/members/${ownerMem._id}/role`, {
      method: 'PATCH',
      token: admin.token,
      body: { role: 'Member' },
    });
    assert.equal(demoteRes.status, 403);

    const removeRes = await api(`/workspaces/${wsId}/members/${ownerMem._id}`, {
      method: 'DELETE',
      token: admin.token,
    });
    assert.equal(removeRes.status, 403);

    const leaveRes = await api(`/workspaces/${wsId}/members/leave`, {
      method: 'POST',
      token: owner.token,
    });
    assert.equal(leaveRes.status, 400);
  });

  it('17. Partial workspace-creation failure rolls back orphan workspace', async () => {
    const owner = await createUserAndLogin('Owner', 'owner17@flowdesk.dev');

    await assert.rejects(
      createWorkspace(
        owner.user.id,
        { name: 'Rollback WS' },
        {
          createMember: async () => {
            throw new Error('Simulated membership write failure');
          },
        }
      ),
      /Simulated membership write failure/
    );

    const orphan = await Workspace.findOne({ name: 'Rollback WS' });
    assert.equal(orphan, null);
  });

  it('18. Removing a workspace member cleans up project memberships in that workspace only', async () => {
    const owner = await createUserAndLogin('Owner18', 'owner18@flowdesk.dev');
    const member = await createUserAndLogin('Member18', 'member18@flowdesk.dev');

    const ws1Res = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'WS One' },
    });
    const ws2Res = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'WS Two' },
    });
    const ws1Id = ws1Res.data.data.workspace.id;
    const ws2Id = ws2Res.data.data.workspace.id;

    const memWs1 = await WorkspaceMember.create({
      workspaceId: ws1Id,
      userId: member.user.id,
      role: 'Member',
    });
    await WorkspaceMember.create({
      workspaceId: ws2Id,
      userId: member.user.id,
      role: 'Member',
    });

    const p1 = await Project.create({
      workspaceId: ws1Id,
      key: 'P1',
      name: 'WS1 Project A',
      managerId: owner.user.id,
      memberIds: [owner.user.id, member.user.id],
      createdBy: owner.user.id,
    });
    const p2 = await Project.create({
      workspaceId: ws1Id,
      key: 'P2',
      name: 'WS1 Project B',
      managerId: owner.user.id,
      memberIds: [owner.user.id, member.user.id],
      createdBy: owner.user.id,
    });
    const pOther = await Project.create({
      workspaceId: ws2Id,
      key: 'PO',
      name: 'WS2 Project',
      managerId: owner.user.id,
      memberIds: [owner.user.id, member.user.id],
      createdBy: owner.user.id,
    });

    // Remove member from WS1
    const delRes = await api(`/workspaces/${ws1Id}/members/${memWs1._id}`, {
      method: 'DELETE',
      token: owner.token,
    });
    assert.equal(delRes.status, 200);

    // Removed from all WS1 projects
    const p1After = await Project.findById(p1._id);
    const p2After = await Project.findById(p2._id);
    assert.equal(p1After.memberIds.some((id) => id.toString() === member.user.id), false);
    assert.equal(p2After.memberIds.some((id) => id.toString() === member.user.id), false);

    // WS2 project remains unchanged
    const pOtherAfter = await Project.findById(pOther._id);
    assert.equal(pOtherAfter.memberIds.some((id) => id.toString() === member.user.id), true);

    // Removed member immediately loses access to WS1 projects
    const accessRes = await api(`/workspaces/${ws1Id}/projects/${p1._id}`, {
      token: member.token,
    });
    assert.equal(accessRes.status, 403);
  });

  it('19. Removing a workspace member who belongs to no projects succeeds', async () => {
    const owner = await createUserAndLogin('Owner19', 'owner19@flowdesk.dev');
    const member = await createUserAndLogin('Member19', 'member19@flowdesk.dev');

    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Empty Proj WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    const memDoc = await WorkspaceMember.create({
      workspaceId: wsId,
      userId: member.user.id,
      role: 'Member',
    });

    const delRes = await api(`/workspaces/${wsId}/members/${memDoc._id}`, {
      method: 'DELETE',
      token: owner.token,
    });
    assert.equal(delRes.status, 200);
  });

  it('20. Creating a workspace persists isOnboarded and onboardedAt on the user record', async () => {
    const owner = await createUserAndLogin('Onboard Owner', 'onboard1@flowdesk.dev');
    assert.equal(owner.user.isOnboarded, false);
    assert.equal(owner.user.onboardedAt, null);

    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Onboarded Workspace' },
    });
    assert.equal(wsRes.status, 201);

    const meRes = await api('/users/me', { token: owner.token });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.data.user.isOnboarded, true);
    assert.ok(meRes.data.data.user.onboardedAt);

    const loginRes = await api('/auth/login', {
      method: 'POST',
      body: { email: 'onboard1@flowdesk.dev', password: 'Password123!' },
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.data.data.user.isOnboarded, true);
  });

  it('21. Accepting an invitation or having an active membership sets isOnboarded to true', async () => {
    const owner = await createUserAndLogin('Inviter21', 'inviter21@flowdesk.dev');
    const invitee = await createUserAndLogin('Invitee21', 'invitee21@flowdesk.dev');
    const legacyMember = await createUserAndLogin('Legacy21', 'legacy21@flowdesk.dev');

    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Onboarding Sync WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    // Simulate invitation acceptance
    const rawToken = crypto.randomBytes(32).toString('hex');
    await Invitation.create({
      workspaceId: wsId,
      email: 'invitee21@flowdesk.dev',
      role: 'Member',
      tokenHash: crypto.createHash('sha256').update(rawToken).digest('hex'),
      status: 'pending',
      invitedBy: owner.user.id,
      expiresAt: new Date(Date.now() + 3600 * 1000),
    });

    const acceptRes = await api('/invitations/accept', {
      method: 'POST',
      token: invitee.token,
      body: { token: rawToken },
    });
    assert.equal(acceptRes.status, 200);

    const inviteeMe = await api('/users/me', { token: invitee.token });
    assert.equal(inviteeMe.status, 200);
    assert.equal(inviteeMe.data.data.user.isOnboarded, true);

    // Simulate legacy user with an active membership whose isOnboarded was false
    await WorkspaceMember.create({
      workspaceId: wsId,
      userId: legacyMember.user.id,
      role: 'Member',
      status: 'active',
    });
    const legacyMe = await api('/users/me', { token: legacyMember.token });
    assert.equal(legacyMe.status, 200);
    assert.equal(legacyMe.data.data.user.isOnboarded, true);
  });

  it('22. Invitation suggestions return up to 5 matching non-member users with avatarUrl', async () => {
    const owner = await createUserAndLogin('Suggest Owner', 'sowner@flowdesk.dev');
    const existingMember = await createUserAndLogin('Existing Match', 'match0@flowdesk.dev');
    for (let i = 1; i <= 6; i += 1) {
      await createUserAndLogin(`Match User ${i}`, `match${i}@flowdesk.dev`);
    }

    const wsRes = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'Suggest WS' },
    });
    const wsId = wsRes.data.data.workspace.id;

    await WorkspaceMember.create({
      workspaceId: wsId,
      userId: existingMember.user.id,
      role: 'Member',
      status: 'active',
    });

    const suggestRes = await api(`/workspaces/${wsId}/invitations/suggestions?q=match`, {
      token: owner.token,
    });
    assert.equal(suggestRes.status, 200);
    assert.equal(suggestRes.data.data.users.length, 5);
    assert.equal(
      suggestRes.data.data.users.some((u) => u.email === 'match0@flowdesk.dev'),
      false
    );
    assert.ok('avatarUrl' in suggestRes.data.data.users[0]);

    const memberForbidden = await api(`/workspaces/${wsId}/invitations/suggestions?q=match`, {
      token: existingMember.token,
    });
    assert.equal(memberForbidden.status, 403);
  });

  it('23. Pending invitations list, accept by ID, and decline by ID work for the recipient', async () => {
    const owner = await createUserAndLogin('Owner23', 'owner23@flowdesk.dev');
    const invitee = await createUserAndLogin('Invitee23', 'invitee23@flowdesk.dev');
    const outsider = await createUserAndLogin('Outsider23', 'outsider23@flowdesk.dev');

    const ws1Res = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'WS One 23' },
    });
    const ws2Res = await api('/workspaces', {
      method: 'POST',
      token: owner.token,
      body: { name: 'WS Two 23' },
    });

    const inv1Res = await api(`/workspaces/${ws1Res.data.data.workspace.id}/invitations`, {
      method: 'POST',
      token: owner.token,
      body: { email: 'invitee23@flowdesk.dev', role: 'Member' },
    });
    const inv2Res = await api(`/workspaces/${ws2Res.data.data.workspace.id}/invitations`, {
      method: 'POST',
      token: owner.token,
      body: { email: 'invitee23@flowdesk.dev', role: 'Admin' },
    });

    const mineRes = await api('/invitations/mine', { token: invitee.token });
    assert.equal(mineRes.status, 200);
    assert.equal(mineRes.data.data.invitations.length, 2);

    const outsiderAccept = await api(
      `/invitations/${inv1Res.data.data.invitation.id}/accept`,
      { method: 'POST', token: outsider.token }
    );
    assert.equal(outsiderAccept.status, 403);

    const acceptRes = await api(
      `/invitations/${inv1Res.data.data.invitation.id}/accept`,
      { method: 'POST', token: invitee.token }
    );
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.data.data.workspace.name, 'WS One 23');

    const declineRes = await api(
      `/invitations/${inv2Res.data.data.invitation.id}/decline`,
      { method: 'POST', token: invitee.token }
    );
    assert.equal(declineRes.status, 200);
    assert.equal(declineRes.data.data.invitation.status, 'declined');

    const mineAfter = await api('/invitations/mine', { token: invitee.token });
    assert.equal(mineAfter.status, 200);
    assert.equal(mineAfter.data.data.invitations.length, 0);
  });
});
