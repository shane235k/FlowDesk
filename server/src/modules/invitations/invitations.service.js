import crypto from 'node:crypto';
import mongoose from 'mongoose';
import env from '../../config/env.js';
import AppError from '../../utils/AppError.js';
import User from '../users/user.model.js';
import Workspace, { toWorkspaceDTO } from '../workspaces/workspace.model.js';
import WorkspaceMember from '../memberships/workspaceMember.model.js';
import Invitation, { toInvitationDTO } from './invitation.model.js';
import { logActivity } from '../activity/activity.service.js';
import { createNotifications } from '../notifications/notifications.service.js';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Returns up to 5 registered users matching the search query by name or email,
 * excluding active workspace members and users with an active pending invite.
 */
export async function suggestInviteCandidates(workspaceId, rawQuery = '') {
  const q = String(rawQuery || '').trim();
  if (q.length < 2) {
    return { users: [] };
  }

  const regex = new RegExp(escapeRegex(q), 'i');
  const [memberUserIds, pendingEmails] = await Promise.all([
    WorkspaceMember.find({ workspaceId, status: 'active' }).distinct('userId'),
    Invitation.find({
      workspaceId,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    }).distinct('email'),
  ]);

  const users = await User.find({
    _id: { $nin: memberUserIds },
    email: { $nin: pendingEmails },
    $or: [{ name: regex }, { email: regex }],
  })
    .select('name email avatarUrl')
    .sort({ name: 1 })
    .limit(5)
    .lean();

  return {
    users: users.map((u) => ({
      id: u._id.toString(),
      name: u.name,
      email: u.email,
      avatarUrl: u.avatarUrl || '',
    })),
  };
}

export async function listMyPendingInvitations(user) {
  const normalizedEmail = user.email.toLowerCase();
  const now = new Date();

  await Invitation.updateMany(
    {
      email: normalizedEmail,
      status: 'pending',
      expiresAt: { $lte: now },
    },
    { $set: { status: 'expired' } }
  );

  const invitations = await Invitation.find({
    email: normalizedEmail,
    status: 'pending',
    expiresAt: { $gt: now },
  })
    .populate('workspaceId', 'name description')
    .populate('invitedBy', 'name email avatarUrl')
    .sort({ createdAt: -1 });

  return {
    invitations: invitations.filter((inv) => inv.workspaceId).map(toInvitationDTO),
  };
}

export async function listInvitations(workspaceId) {
  const now = new Date();
  await Invitation.updateMany(
    {
      workspaceId,
      status: 'pending',
      expiresAt: { $lte: now },
    },
    { $set: { status: 'expired' } }
  );

  const invitations = await Invitation.find({ workspaceId })
    .populate('invitedBy', 'name email')
    .sort({ createdAt: -1 });

  return {
    invitations: invitations.map(toInvitationDTO),
  };
}

export async function createInvitation(
  workspace,
  inviterId,
  { email, role },
  logDevInvite = console.info
) {
  const normalizedEmail = email.trim().toLowerCase();
  const now = new Date();

  // Expire any stale pending invitations so the partial unique index never blocks reinvitation
  await Invitation.updateMany(
    {
      workspaceId: workspace._id,
      email: normalizedEmail,
      status: 'pending',
      expiresAt: { $lte: now },
    },
    { $set: { status: 'expired' } }
  );

  const existingUser = await User.findOne({ email: normalizedEmail }).lean();
  if (existingUser) {
    const existingMember = await WorkspaceMember.findOne({
      workspaceId: workspace._id,
      userId: existingUser._id,
      status: 'active',
    }).lean();
    if (existingMember) {
      throw new AppError(
        'User is already a member of this workspace',
        409,
        'ALREADY_MEMBER'
      );
    }
  }

  const existingPending = await Invitation.findOne({
    workspaceId: workspace._id,
    email: normalizedEmail,
    status: 'pending',
  }).lean();

  if (existingPending) {
    throw new AppError(
      'A pending invitation already exists for this email',
      409,
      'DUPLICATE_INVITATION'
    );
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const invitation = await Invitation.create({
    workspaceId: workspace._id,
    email: normalizedEmail,
    role,
    tokenHash: hashToken(rawToken),
    status: 'pending',
    invitedBy: inviterId,
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
  });

  if (env.NODE_ENV === 'development') {
    const inviteUrl = `${env.CLIENT_URL}/invitations/accept?token=${rawToken}`;
    logDevInvite(`[DEV ONLY] Workspace invitation for ${normalizedEmail}: ${inviteUrl}`);
  }

  await logActivity({
    workspaceId: workspace._id,
    actorId: inviterId,
    entityType: 'invitation',
    entityId: invitation._id,
    action: 'invitation.created',
    metadata: { email: normalizedEmail, role },
  });

  if (existingUser) {
    await createNotifications([
      {
        recipientId: existingUser._id,
        workspaceId: workspace._id,
        actorId: inviterId,
        type: 'workspace_invitation',
        entityType: 'invitation',
        entityId: invitation._id,
        title: `Invited to ${workspace.name}`,
        message: `You were invited to join ${workspace.name} as ${role}`,
      },
    ]);
  }

  return {
    invitation: toInvitationDTO(invitation),
  };
}

export async function revokeInvitation(workspaceId, invitationId, actorId = null) {
  if (!mongoose.Types.ObjectId.isValid(invitationId)) {
    throw new AppError('Invalid invitation identifier', 400, 'INVALID_ID');
  }

  const invitation = await Invitation.findOne({
    _id: invitationId,
    workspaceId,
  });

  if (!invitation) {
    throw new AppError('Invitation not found', 404, 'INVITATION_NOT_FOUND');
  }

  if (invitation.status !== 'pending') {
    throw new AppError(
      'Only pending invitations can be revoked',
      400,
      'INVALID_INVITATION_STATUS'
    );
  }

  invitation.status = 'revoked';
  await invitation.save();

  if (actorId) {
    await logActivity({
      workspaceId,
      actorId,
      entityType: 'invitation',
      entityId: invitation._id,
      action: 'invitation.revoked',
      metadata: { email: invitation.email },
    });
  }

  return {
    invitation: toInvitationDTO(invitation),
  };
}

async function completeInvitationAcceptance(user, invitation) {
  if (!invitation) {
    throw new AppError('Invitation not found', 404, 'INVITATION_NOT_FOUND');
  }

  if (invitation.status !== 'pending') {
    throw new AppError(
      `Invitation is ${invitation.status} and cannot be used`,
      400,
      'INVALID_INVITATION'
    );
  }

  if (invitation.expiresAt <= new Date()) {
    invitation.status = 'expired';
    await invitation.save();
    throw new AppError('Invitation has expired', 400, 'INVITATION_EXPIRED');
  }

  if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
    throw new AppError(
      'This invitation was issued for a different email address',
      403,
      'EMAIL_MISMATCH'
    );
  }

  const workspace = await Workspace.findById(invitation.workspaceId);
  if (!workspace) {
    throw new AppError('Workspace no longer exists', 404, 'WORKSPACE_NOT_FOUND');
  }

  const existingMember = await WorkspaceMember.findOne({
    workspaceId: workspace._id,
    userId: user._id,
  });

  if (existingMember) {
    invitation.status = 'accepted';
    await invitation.save();
    throw new AppError('You are already a member of this workspace', 409, 'ALREADY_MEMBER');
  }

  await WorkspaceMember.create({
    workspaceId: workspace._id,
    userId: user._id,
    role: invitation.role,
    status: 'active',
  });

  await User.updateOne(
    { _id: user._id, isOnboarded: { $ne: true } },
    { $set: { isOnboarded: true, onboardedAt: new Date() } }
  );

  invitation.status = 'accepted';
  await invitation.save();

  await logActivity({
    workspaceId: workspace._id,
    actorId: user._id,
    entityType: 'invitation',
    entityId: invitation._id,
    action: 'invitation.accepted',
    metadata: { role: invitation.role },
  });

  return {
    workspace: toWorkspaceDTO(workspace, invitation.role),
  };
}

export async function acceptInvitation(user, rawToken) {
  const tokenHash = hashToken(rawToken);
  const invitation = await Invitation.findOne({ tokenHash }).select('+tokenHash');

  if (!invitation) {
    throw new AppError('Invitation token is invalid', 400, 'INVALID_INVITATION');
  }

  return completeInvitationAcceptance(user, invitation);
}

export async function acceptInvitationById(user, invitationId) {
  if (!mongoose.Types.ObjectId.isValid(invitationId)) {
    throw new AppError('Invalid invitation identifier', 400, 'INVALID_ID');
  }
  const invitation = await Invitation.findById(invitationId);
  return completeInvitationAcceptance(user, invitation);
}

export async function declineInvitationById(user, invitationId) {
  if (!mongoose.Types.ObjectId.isValid(invitationId)) {
    throw new AppError('Invalid invitation identifier', 400, 'INVALID_ID');
  }
  const invitation = await Invitation.findById(invitationId);
  if (!invitation) {
    throw new AppError('Invitation not found', 404, 'INVITATION_NOT_FOUND');
  }
  if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
    throw new AppError(
      'This invitation was issued for a different email address',
      403,
      'EMAIL_MISMATCH'
    );
  }
  if (invitation.status !== 'pending') {
    throw new AppError(
      'Only pending invitations can be declined',
      400,
      'INVALID_INVITATION_STATUS'
    );
  }

  invitation.status = 'declined';
  await invitation.save();

  await logActivity({
    workspaceId: invitation.workspaceId,
    actorId: user._id,
    entityType: 'invitation',
    entityId: invitation._id,
    action: 'invitation.declined',
    metadata: { email: invitation.email },
  });

  return {
    invitation: toInvitationDTO(invitation),
  };
}
