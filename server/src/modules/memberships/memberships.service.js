import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import Project from '../projects/project.model.js';
import WorkspaceMember, { toMemberDTO } from './workspaceMember.model.js';
import { logActivity } from '../activity/activity.service.js';
import { createNotifications } from '../notifications/notifications.service.js';
import { emitToRoom } from '../../realtime/emitter.js';
import { evictUserFromWorkspace } from '../../realtime/socket.js';

async function cleanupProjectMemberships(workspaceId, userId) {
  await Project.updateMany(
    { workspaceId, memberIds: userId },
    { $pull: { memberIds: userId } }
  );
}

async function deleteMembershipWithCleanup(member) {
  const snapshot = {
    _id: member._id,
    workspaceId: member.workspaceId,
    userId: member.userId,
    role: member.role,
    status: member.status,
    joinedAt: member.joinedAt,
  };

  await WorkspaceMember.deleteOne({ _id: member._id });

  try {
    await cleanupProjectMemberships(member.workspaceId, member.userId);
  } catch (error) {
    await WorkspaceMember.create(snapshot).catch(() => {});
    throw error;
  }
}

export async function listMembers(workspaceId) {
  const members = await WorkspaceMember.find({
    workspaceId,
    status: 'active',
  })
    .populate('userId', 'name email avatarUrl')
    .sort({ joinedAt: 1 });

  return {
    members: members.map(toMemberDTO),
  };
}

export async function updateMemberRole(workspaceId, memberId, role, actorId = null) {
  if (!mongoose.Types.ObjectId.isValid(memberId)) {
    throw new AppError('Invalid member identifier', 400, 'INVALID_ID');
  }

  const member = await WorkspaceMember.findOne({
    _id: memberId,
    workspaceId,
  }).populate('userId', 'name email avatarUrl');

  if (!member) {
    throw new AppError('Workspace member not found', 404, 'MEMBER_NOT_FOUND');
  }

  if (member.role === 'Owner') {
    throw new AppError(
      'Cannot change the role of the workspace Owner',
      403,
      'OWNER_PROTECTED'
    );
  }

  const previousRole = member.role;
  member.role = role;
  await member.save();

  const dto = toMemberDTO(member);

  if (actorId) {
    await logActivity({
      workspaceId,
      actorId,
      entityType: 'member',
      entityId: member._id,
      action: 'member.role_changed',
      metadata: { targetUserId: dto.userId, from: previousRole, to: role },
    });
    await createNotifications([
      {
        recipientId: member.userId._id || member.userId,
        workspaceId,
        actorId,
        type: 'member_role_changed',
        entityType: 'member',
        entityId: member._id,
        title: 'Workspace role updated',
        message: `Your workspace role was updated from ${previousRole} to ${role}`,
      },
    ]);
  }

  emitToRoom(`workspace:${workspaceId.toString()}`, 'member:updated', {
    member: dto,
  });

  return {
    member: dto,
  };
}

export async function removeMember(workspaceId, memberId, actorId) {
  if (!mongoose.Types.ObjectId.isValid(memberId)) {
    throw new AppError('Invalid member identifier', 400, 'INVALID_ID');
  }

  const member = await WorkspaceMember.findOne({
    _id: memberId,
    workspaceId,
  });

  if (!member) {
    throw new AppError('Workspace member not found', 404, 'MEMBER_NOT_FOUND');
  }

  if (member.role === 'Owner') {
    throw new AppError(
      'Cannot remove the workspace Owner',
      403,
      'OWNER_PROTECTED'
    );
  }

  if (member.userId.toString() === actorId.toString()) {
    throw new AppError(
      'Use the leave workspace action to remove yourself',
      400,
      'USE_LEAVE_ENDPOINT'
    );
  }

  await deleteMembershipWithCleanup(member);
  await evictUserFromWorkspace(member.userId, workspaceId);

  await logActivity({
    workspaceId,
    actorId,
    entityType: 'member',
    entityId: member._id,
    action: 'member.removed',
    metadata: { removedUserId: member.userId.toString() },
  });

  emitToRoom(`workspace:${workspaceId.toString()}`, 'member:removed', {
    userId: member.userId.toString(),
  });

  return {
    message: 'Member removed from workspace',
  };
}

export async function leaveWorkspace(workspaceId, userId) {
  const member = await WorkspaceMember.findOne({
    workspaceId,
    userId,
    status: 'active',
  });

  if (!member) {
    throw new AppError('Membership not found', 404, 'MEMBER_NOT_FOUND');
  }

  if (member.role === 'Owner') {
    throw new AppError(
      'Workspace Owner must transfer ownership before leaving',
      400,
      'OWNER_CANNOT_LEAVE'
    );
  }

  await deleteMembershipWithCleanup(member);
  await evictUserFromWorkspace(userId, workspaceId);

  await logActivity({
    workspaceId,
    actorId: userId,
    entityType: 'member',
    entityId: member._id,
    action: 'member.left',
    metadata: {},
  });

  return {
    message: 'You have left the workspace',
  };
}
