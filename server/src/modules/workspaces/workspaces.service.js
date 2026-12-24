import crypto from 'node:crypto';
import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import User from '../users/user.model.js';
import Workspace, { toWorkspaceDTO } from './workspace.model.js';
import WorkspaceMember from '../memberships/workspaceMember.model.js';
import Invitation from '../invitations/invitation.model.js';
import Project from '../projects/project.model.js';
import Task from '../tasks/task.model.js';
import Comment from '../comments/comment.model.js';
import ActivityLog from '../activity/activity.model.js';
import Notification from '../notifications/notification.model.js';
import { logActivity } from '../activity/activity.service.js';
import { createNotifications } from '../notifications/notifications.service.js';
import { cleanupAttachmentsByFilter } from '../attachments/attachments.service.js';
import { emitToRoom } from '../../realtime/emitter.js';

function generateSlug(name) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'workspace'}-${suffix}`;
}

/**
 * Creates a workspace and its initial Owner membership using ordered writes
 * with a compensating delete if membership creation fails.
 */
export async function createWorkspace(userId, { name, description = '' }, deps = {}) {
  const createMemberFn =
    deps.createMember || ((data) => WorkspaceMember.create(data));

  const workspace = await Workspace.create({
    name,
    slug: generateSlug(name),
    description,
    ownerId: userId,
  });

  try {
    await createMemberFn({
      workspaceId: workspace._id,
      userId,
      role: 'Owner',
      status: 'active',
    });
  } catch (error) {
    await Workspace.deleteOne({ _id: workspace._id });
    throw error;
  }

  await User.updateOne(
    { _id: userId, isOnboarded: { $ne: true } },
    { $set: { isOnboarded: true, onboardedAt: new Date() } }
  );

  await logActivity({
    workspaceId: workspace._id,
    actorId: userId,
    entityType: 'workspace',
    entityId: workspace._id,
    action: 'workspace.created',
    metadata: { name: workspace.name },
  });

  return {
    workspace: toWorkspaceDTO(workspace, 'Owner'),
  };
}

export async function listUserWorkspaces(userId) {
  const memberships = await WorkspaceMember.find({
    userId,
    status: 'active',
  })
    .populate('workspaceId')
    .sort({ joinedAt: 1 });

  const workspaces = memberships
    .filter((m) => m.workspaceId)
    .map((m) => toWorkspaceDTO(m.workspaceId, m.role));

  if (workspaces.length > 0) {
    await User.updateOne(
      { _id: userId, isOnboarded: { $ne: true } },
      { $set: { isOnboarded: true, onboardedAt: new Date() } }
    );
  }

  return { workspaces };
}

export function getWorkspaceDetails(workspace, role) {
  return {
    workspace: toWorkspaceDTO(workspace, role),
  };
}

export async function updateWorkspace(workspace, role, updates, actorId = null) {
  if (updates.name !== undefined) {
    workspace.name = updates.name;
  }
  if (updates.description !== undefined) {
    workspace.description = updates.description;
  }
  if (updates.settings !== undefined) {
    workspace.settings = {
      allowMemberInvites:
        updates.settings.allowMemberInvites ??
        workspace.settings?.allowMemberInvites ??
        false,
    };
  }

  await workspace.save();
  const dto = toWorkspaceDTO(workspace, role);

  if (actorId) {
    await logActivity({
      workspaceId: workspace._id,
      actorId,
      entityType: 'workspace',
      entityId: workspace._id,
      action: 'workspace.updated',
      metadata: { name: workspace.name },
    });
  }
  emitToRoom(`workspace:${workspace._id.toString()}`, 'workspace:updated', {
    workspace: dto,
  });

  return {
    workspace: dto,
  };
}

export async function transferOwnership(workspace, currentOwnerId, targetUserId) {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw new AppError('Invalid target user identifier', 400, 'INVALID_ID');
  }

  if (currentOwnerId.toString() === targetUserId) {
    throw new AppError('You are already the workspace Owner', 400, 'INVALID_OPERATION');
  }

  const targetMembership = await WorkspaceMember.findOne({
    workspaceId: workspace._id,
    userId: targetUserId,
    status: 'active',
  });

  if (!targetMembership) {
    throw new AppError(
      'Target user must be an active member of this workspace',
      404,
      'MEMBER_NOT_FOUND'
    );
  }

  const ownerMembership = await WorkspaceMember.findOne({
    workspaceId: workspace._id,
    userId: currentOwnerId,
    role: 'Owner',
  });

  if (!ownerMembership) {
    throw new AppError('Current Owner membership not found', 403, 'FORBIDDEN');
  }

  targetMembership.role = 'Owner';
  await targetMembership.save();

  ownerMembership.role = 'Admin';
  await ownerMembership.save();

  workspace.ownerId = targetMembership.userId;
  await workspace.save();

  await logActivity({
    workspaceId: workspace._id,
    actorId: currentOwnerId,
    entityType: 'workspace',
    entityId: workspace._id,
    action: 'workspace.ownership_transferred',
    metadata: { newOwnerId: targetUserId },
  });

  await createNotifications([
    {
      recipientId: targetMembership.userId,
      workspaceId: workspace._id,
      actorId: currentOwnerId,
      type: 'ownership_transferred',
      entityType: 'workspace',
      entityId: workspace._id,
      title: `Workspace ownership transferred`,
      message: `You are now the Owner of ${workspace.name}`,
    },
  ]);

  return {
    workspace: toWorkspaceDTO(workspace, 'Admin'),
  };
}

export async function deleteWorkspace(workspace, confirmName) {
  if (confirmName !== workspace.name) {
    throw new AppError(
      'Workspace name confirmation does not match',
      400,
      'CONFIRMATION_MISMATCH'
    );
  }

  await cleanupAttachmentsByFilter({ workspaceId: workspace._id });
  await Comment.deleteMany({ workspaceId: workspace._id });
  await Task.deleteMany({ workspaceId: workspace._id });
  await Project.deleteMany({ workspaceId: workspace._id });
  await WorkspaceMember.deleteMany({ workspaceId: workspace._id });
  await Invitation.deleteMany({ workspaceId: workspace._id });
  await ActivityLog.deleteMany({ workspaceId: workspace._id });
  await Notification.deleteMany({ workspaceId: workspace._id });
  await Workspace.deleteOne({ _id: workspace._id });

  return {
    message: 'Workspace deleted successfully',
  };
}
