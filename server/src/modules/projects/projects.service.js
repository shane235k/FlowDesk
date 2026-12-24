import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import WorkspaceMember from '../memberships/workspaceMember.model.js';
import Task from '../tasks/task.model.js';
import Comment from '../comments/comment.model.js';
import Project, { toProjectDTO } from './project.model.js';
import { logActivity } from '../activity/activity.service.js';
import { createNotifications } from '../notifications/notifications.service.js';
import { cleanupAttachmentsByFilter } from '../attachments/attachments.service.js';
import { emitToRoom } from '../../realtime/emitter.js';
import { evictUserFromProject } from '../../realtime/socket.js';

function deriveProjectKey(name) {
  const letters = name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const base = (letters.slice(0, 4) || 'PRJ').padEnd(2, 'X');
  return base;
}

function validateDateRange(startDate, dueDate) {
  if (startDate && dueDate && new Date(dueDate) < new Date(startDate)) {
    throw new AppError('Due date cannot be earlier than start date', 400, 'INVALID_DATE_RANGE');
  }
}

async function assertWorkspaceMembersExist(workspaceId, userIds) {
  const uniqueIds = [...new Set(userIds.map((id) => id.toString()))];
  for (const id of uniqueIds) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid user identifier', 400, 'INVALID_ID');
    }
  }

  const count = await WorkspaceMember.countDocuments({
    workspaceId,
    userId: { $in: uniqueIds },
    status: 'active',
  });

  if (count !== uniqueIds.length) {
    throw new AppError(
      'All project members and managers must be active members of this workspace',
      400,
      'INVALID_WORKSPACE_MEMBER'
    );
  }

  return uniqueIds;
}

export async function createProject(workspaceId, workspaceRole, userId, payload) {
  const isAdminOrOwner = workspaceRole === 'Owner' || workspaceRole === 'Admin';
  let resolvedManagerId;

  if (isAdminOrOwner) {
    if (!payload.managerId) {
      throw new AppError(
        'Owner or Admin must explicitly select a Project Manager',
        400,
        'MANAGER_REQUIRED'
      );
    }
    resolvedManagerId = payload.managerId;
  } else {
    const isExistingProjectManager = await Project.exists({
      workspaceId,
      managerId: userId,
    });
    if (!isExistingProjectManager) {
      throw new AppError(
        'Only Owner, Admin, or an eligible Project Manager can create projects',
        403,
        'FORBIDDEN'
      );
    }
    resolvedManagerId = userId.toString();
  }

  validateDateRange(payload.startDate, payload.dueDate);

  const memberIds = await assertWorkspaceMembersExist(workspaceId, [
    resolvedManagerId,
    ...(payload.memberIds || []),
  ]);

  const key = payload.key || `${deriveProjectKey(payload.name)}${Math.floor(10 + Math.random() * 89)}`;

  const project = await Project.create({
    workspaceId,
    key,
    name: payload.name,
    description: payload.description || '',
    managerId: resolvedManagerId,
    memberIds,
    status: payload.status || 'Active',
    startDate: payload.startDate ?? null,
    dueDate: payload.dueDate ?? null,
    createdBy: userId,
  });

  const dto = toProjectDTO(project);

  await logActivity({
    workspaceId,
    projectId: project._id,
    actorId: userId,
    entityType: 'project',
    entityId: project._id,
    action: 'project.created',
    metadata: { name: project.name, key: project.key },
  });

  emitToRoom(`workspace:${workspaceId.toString()}`, 'project:created', {
    project: dto,
  });

  return { project: dto };
}

export async function listProjects(workspaceId, workspaceRole, userId, query = {}) {
  const filter = { workspaceId };

  if (workspaceRole !== 'Owner' && workspaceRole !== 'Admin') {
    filter.$or = [{ managerId: userId }, { memberIds: userId }];
  }

  if (query.status) {
    filter.status = query.status;
  }

  if (query.search) {
    filter.name = { $regex: query.search.trim(), $options: 'i' };
  }

  const projects = await Project.find(filter).sort({ createdAt: -1 });
  return {
    projects: projects.map(toProjectDTO),
  };
}

export function getProjectDetails(project) {
  return { project: toProjectDTO(project) };
}

export async function updateProject(project, updates, actorId = null) {
  if (project.status === 'Archived') {
    throw new AppError(
      'Archived projects are read-only. Restore the project before editing.',
      400,
      'PROJECT_ARCHIVED'
    );
  }

  const nextStart = updates.startDate !== undefined ? updates.startDate : project.startDate;
  const nextDue = updates.dueDate !== undefined ? updates.dueDate : project.dueDate;
  validateDateRange(nextStart, nextDue);

  const prevStatus = project.status;
  if (updates.name !== undefined) project.name = updates.name;
  if (updates.description !== undefined) project.description = updates.description;
  if (updates.status !== undefined) project.status = updates.status;
  if (updates.startDate !== undefined) project.startDate = updates.startDate;
  if (updates.dueDate !== undefined) project.dueDate = updates.dueDate;

  await project.save();
  const dto = toProjectDTO(project);

  if (actorId) {
    await logActivity({
      workspaceId: project.workspaceId,
      projectId: project._id,
      actorId,
      entityType: 'project',
      entityId: project._id,
      action:
        updates.status && updates.status !== prevStatus
          ? 'project.status_changed'
          : 'project.updated',
      metadata: {
        name: project.name,
        ...(updates.status ? { from: prevStatus, to: project.status } : {}),
      },
    });
  }

  emitToRoom(`project:${project._id.toString()}`, 'project:updated', { project: dto });
  emitToRoom(`workspace:${project.workspaceId.toString()}`, 'project:updated', { project: dto });

  return { project: dto };
}

export async function archiveProject(project, actorId = null) {
  project.status = 'Archived';
  await project.save();
  const dto = toProjectDTO(project);

  if (actorId) {
    await logActivity({
      workspaceId: project.workspaceId,
      projectId: project._id,
      actorId,
      entityType: 'project',
      entityId: project._id,
      action: 'project.archived',
      metadata: { name: project.name },
    });
  }

  emitToRoom(`project:${project._id.toString()}`, 'project:updated', { project: dto });
  return { project: dto };
}

export async function restoreProject(project, actorId = null) {
  if (project.status !== 'Archived') {
    throw new AppError('Project is not archived', 400, 'INVALID_OPERATION');
  }
  project.status = 'Active';
  await project.save();
  const dto = toProjectDTO(project);

  if (actorId) {
    await logActivity({
      workspaceId: project.workspaceId,
      projectId: project._id,
      actorId,
      entityType: 'project',
      entityId: project._id,
      action: 'project.restored',
      metadata: { name: project.name },
    });
  }

  emitToRoom(`project:${project._id.toString()}`, 'project:updated', { project: dto });
  return { project: dto };
}

export async function deleteProject(project, actorId = null) {
  await cleanupAttachmentsByFilter({ projectId: project._id, workspaceId: project.workspaceId });
  await Comment.deleteMany({ projectId: project._id, workspaceId: project.workspaceId });
  await Task.deleteMany({ projectId: project._id, workspaceId: project.workspaceId });
  await Project.deleteOne({ _id: project._id, workspaceId: project.workspaceId });

  if (actorId) {
    await logActivity({
      workspaceId: project.workspaceId,
      actorId,
      entityType: 'project',
      entityId: project._id,
      action: 'project.deleted',
      metadata: { name: project.name, key: project.key },
    });
  }

  emitToRoom(`workspace:${project.workspaceId.toString()}`, 'project:deleted', {
    projectId: project._id.toString(),
  });
  return { message: 'Project deleted successfully' };
}

export async function listProjectMembers(project) {
  const members = await WorkspaceMember.find({
    workspaceId: project.workspaceId,
    userId: { $in: project.memberIds },
    status: 'active',
  }).populate('userId', 'name email avatarUrl');

  return {
    managerId: project.managerId.toString(),
    members: members
      .filter((m) => m.userId)
      .map((m) => ({
        userId: m.userId._id.toString(),
        name: m.userId.name,
        email: m.userId.email,
        avatarUrl: m.userId.avatarUrl || '',
        workspaceRole: m.role,
        isProjectManager: m.userId._id.toString() === project.managerId.toString(),
      })),
  };
}

export async function addProjectMember(project, userId, actorId = null) {
  if (project.status === 'Archived') {
    throw new AppError('Archived projects are read-only', 400, 'PROJECT_ARCHIVED');
  }

  await assertWorkspaceMembersExist(project.workspaceId, [userId]);

  const alreadyMember = project.memberIds.some((id) => id.toString() === userId);
  if (alreadyMember) {
    throw new AppError(
      'User is already a member of this project',
      409,
      'DUPLICATE_PROJECT_MEMBER'
    );
  }

  project.memberIds.push(userId);
  await project.save();
  const dto = toProjectDTO(project);

  if (actorId) {
    await logActivity({
      workspaceId: project.workspaceId,
      projectId: project._id,
      actorId,
      entityType: 'project',
      entityId: project._id,
      action: 'project.member_added',
      metadata: { addedUserId: userId },
    });
    await createNotifications([
      {
        recipientId: userId,
        workspaceId: project.workspaceId,
        projectId: project._id,
        actorId,
        type: 'project_member_added',
        entityType: 'project',
        entityId: project._id,
        title: `Added to ${project.name}`,
        message: `You were added to project ${project.name} (${project.key})`,
      },
    ]);
  }

  emitToRoom(`project:${project._id.toString()}`, 'project:members_updated', {
    project: dto,
  });

  return { project: dto };
}

export async function removeProjectMember(project, userId, actorId = null) {
  if (project.status === 'Archived') {
    throw new AppError('Archived projects are read-only', 400, 'PROJECT_ARCHIVED');
  }

  if (project.managerId.toString() === userId) {
    throw new AppError(
      'Cannot remove the current Project Manager. Assign a replacement manager first.',
      400,
      'MANAGER_PROTECTED'
    );
  }

  const exists = project.memberIds.some((id) => id.toString() === userId);
  if (!exists) {
    throw new AppError('User is not a member of this project', 404, 'MEMBER_NOT_FOUND');
  }

  project.memberIds = project.memberIds.filter((id) => id.toString() !== userId);
  await project.save();
  const dto = toProjectDTO(project);

  evictUserFromProject(userId, project._id, project.workspaceId);

  if (actorId) {
    await logActivity({
      workspaceId: project.workspaceId,
      projectId: project._id,
      actorId,
      entityType: 'project',
      entityId: project._id,
      action: 'project.member_removed',
      metadata: { removedUserId: userId },
    });
  }

  emitToRoom(`project:${project._id.toString()}`, 'project:members_updated', {
    project: dto,
  });

  return { project: dto };
}

export async function changeProjectManager(project, newManagerId, actorId = null) {
  if (project.status === 'Archived') {
    throw new AppError('Archived projects are read-only', 400, 'PROJECT_ARCHIVED');
  }

  await assertWorkspaceMembersExist(project.workspaceId, [newManagerId]);

  const previousManagerId = project.managerId.toString();
  project.managerId = newManagerId;
  if (!project.memberIds.some((id) => id.toString() === newManagerId)) {
    project.memberIds.push(newManagerId);
  }
  await project.save();
  const dto = toProjectDTO(project);

  if (actorId) {
    await logActivity({
      workspaceId: project.workspaceId,
      projectId: project._id,
      actorId,
      entityType: 'project',
      entityId: project._id,
      action: 'project.manager_changed',
      metadata: { from: previousManagerId, to: newManagerId },
    });
    await createNotifications([
      {
        recipientId: newManagerId,
        workspaceId: project.workspaceId,
        projectId: project._id,
        actorId,
        type: 'project_manager_assigned',
        entityType: 'project',
        entityId: project._id,
        title: `Assigned as Project Manager`,
        message: `You are now Project Manager for ${project.name} (${project.key})`,
      },
    ]);
  }

  emitToRoom(`project:${project._id.toString()}`, 'project:updated', { project: dto });

  return { project: dto };
}
