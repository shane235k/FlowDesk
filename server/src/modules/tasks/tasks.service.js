import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import Project from '../projects/project.model.js';
import Comment from '../comments/comment.model.js';
import Task, { toTaskDTO } from './task.model.js';
import { logActivity } from '../activity/activity.service.js';
import { createNotifications } from '../notifications/notifications.service.js';
import { cleanupAttachmentsByFilter } from '../attachments/attachments.service.js';
import { emitToRoom } from '../../realtime/emitter.js';

const MEMBER_ALLOWED_TRANSITIONS = {
  'To Do': ['In Progress'],
  'In Progress': ['In Review'],
  'In Review': ['In Progress'],
  Done: [],
};

const MEMBER_PROTECTED_FIELDS = [
  'title',
  'description',
  'type',
  'priority',
  'assigneeId',
  'startDate',
  'dueDate',
  'labels',
];

function validateDateRange(startDate, dueDate) {
  if (startDate && dueDate && new Date(dueDate) < new Date(startDate)) {
    throw new AppError(
      'Due date cannot be earlier than start date',
      400,
      'INVALID_DATE_RANGE'
    );
  }
}

function assertAssigneeInProject(project, assigneeId) {
  if (!assigneeId) return;
  if (!mongoose.Types.ObjectId.isValid(assigneeId)) {
    throw new AppError('Invalid assignee identifier', 400, 'INVALID_ID');
  }
  const eligible =
    project.managerId.toString() === assigneeId ||
    project.memberIds.some((id) => id.toString() === assigneeId);

  if (!eligible) {
    throw new AppError(
      'Assignee must be an active member of this project',
      400,
      'INVALID_ASSIGNEE'
    );
  }
}

export async function createTask(
  project,
  isProjectManager,
  reporterId,
  payload,
  deps = {}
) {
  if (!isProjectManager) {
    throw new AppError(
      'Members do not have permission to create tasks',
      403,
      'FORBIDDEN'
    );
  }

  if (project.status === 'Archived') {
    throw new AppError(
      'Cannot create tasks in an archived project',
      400,
      'PROJECT_ARCHIVED'
    );
  }

  validateDateRange(payload.startDate, payload.dueDate);
  assertAssigneeInProject(project, payload.assigneeId);

  const updatedProject = await Project.findOneAndUpdate(
    {
      _id: project._id,
      workspaceId: project.workspaceId,
      status: { $ne: 'Archived' },
    },
    { $inc: { taskCounter: 1 } },
    { new: true }
  );

  if (!updatedProject) {
    throw new AppError(
      'Project not found or archived',
      400,
      'PROJECT_UNAVAILABLE'
    );
  }

  const taskNumber = updatedProject.taskCounter;
  const key = `${updatedProject.key}-${taskNumber}`;

  const createTaskFn = deps.createTask || ((doc) => Task.create(doc));
  const task = await createTaskFn({
    workspaceId: updatedProject.workspaceId,
    projectId: updatedProject._id,
    taskNumber,
    key,
    title: payload.title,
    description: payload.description || '',
    type: payload.type || 'Task',
    status: payload.status || 'To Do',
    priority: payload.priority || 'Medium',
    assigneeId: payload.assigneeId || null,
    reporterId,
    startDate: payload.startDate ?? null,
    dueDate: payload.dueDate ?? null,
    labels: payload.labels || [],
    checklist: (payload.checklist || []).map((item) => ({
      title: item.title,
      completed: Boolean(item.completed),
    })),
  });

  const dto = toTaskDTO(task);

  await logActivity({
    workspaceId: updatedProject.workspaceId,
    projectId: updatedProject._id,
    taskId: task._id,
    actorId: reporterId,
    entityType: 'task',
    entityId: task._id,
    action: 'task.created',
    metadata: { key: task.key, title: task.title },
  });

  if (task.assigneeId) {
    await createNotifications([
      {
        recipientId: task.assigneeId,
        workspaceId: updatedProject.workspaceId,
        projectId: updatedProject._id,
        taskId: task._id,
        actorId: reporterId,
        type: 'task_assigned',
        entityType: 'task',
        entityId: task._id,
        title: `Assigned to ${task.key}`,
        message: `You were assigned to ${task.key}: ${task.title}`,
      },
    ]);
  }

  emitToRoom(`project:${updatedProject._id.toString()}`, 'task:created', {
    task: dto,
  });

  return { task: dto };
}

export async function listProjectTasks(project, query = {}) {
  const filter = {
    workspaceId: project.workspaceId,
    projectId: project._id,
  };

  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;
  if (query.assigneeId) {
    if (!mongoose.Types.ObjectId.isValid(query.assigneeId)) {
      throw new AppError('Invalid assignee filter', 400, 'INVALID_ID');
    }
    filter.assigneeId = query.assigneeId;
  }
  if (query.label) filter.labels = query.label.toLowerCase();
  if (query.search) {
    filter.$or = [
      { title: { $regex: query.search.trim(), $options: 'i' } },
      { key: { $regex: query.search.trim(), $options: 'i' } },
    ];
  }

  const allowedSorts = ['createdAt', 'updatedAt', 'dueDate', 'priority', 'title', 'taskNumber'];
  const sortBy = allowedSorts.includes(query.sortBy) ? query.sortBy : 'createdAt';
  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 50));
  const skip = (page - 1) * limit;

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .sort({ [sortBy]: sortOrder })
      .skip(skip)
      .limit(limit),
    Task.countDocuments(filter),
  ]);

  return {
    tasks: tasks.map(toTaskDTO),
    pagination: { page, limit, total },
  };
}

export async function listMyTasks(workspaceId, workspaceRole, userId, query = {}) {
  const projectFilter = { workspaceId };
  if (workspaceRole !== 'Owner' && workspaceRole !== 'Admin') {
    projectFilter.$or = [{ managerId: userId }, { memberIds: userId }];
  }

  const accessibleProjects = await Project.find(projectFilter).select('_id');
  const projectIds = accessibleProjects.map((p) => p._id);

  const filter = {
    workspaceId,
    projectId: { $in: projectIds },
    assigneeId: userId,
  };
  if (query.status) filter.status = query.status;
  if (query.priority) filter.priority = query.priority;

  const tasks = await Task.find(filter).sort({ dueDate: 1, createdAt: -1 });
  return {
    tasks: tasks.map(toTaskDTO),
  };
}

export function getTaskDetails(task) {
  return { task: toTaskDTO(task) };
}

export async function updateTask(task, project, isProjectManager, userId, updates) {
  if (project.status === 'Archived') {
    throw new AppError(
      'Cannot modify tasks in an archived project',
      400,
      'PROJECT_ARCHIVED'
    );
  }

  if (updates.version !== undefined && updates.version !== task.version) {
    throw new AppError(
      'Task was modified by another user. Please refresh and try again.',
      409,
      'CONFLICT'
    );
  }

  const prevStatus = task.status;
  const prevAssigneeId = task.assigneeId ? task.assigneeId.toString() : null;
  const prevPriority = task.priority;

  if (!isProjectManager) {
    if (!task.assigneeId || task.assigneeId.toString() !== userId.toString()) {
      throw new AppError(
        'Members can only update tasks assigned to them',
        403,
        'FORBIDDEN'
      );
    }

    const attemptedProtected = MEMBER_PROTECTED_FIELDS.filter(
      (field) => updates[field] !== undefined
    );
    if (attemptedProtected.length > 0) {
      throw new AppError(
        `Members cannot modify protected fields: ${attemptedProtected.join(', ')}`,
        403,
        'FORBIDDEN'
      );
    }

    if (updates.status !== undefined && updates.status !== task.status) {
      const allowedNext = MEMBER_ALLOWED_TRANSITIONS[task.status] || [];
      if (!allowedNext.includes(updates.status)) {
        throw new AppError(
          `Members cannot transition task from "${task.status}" to "${updates.status}"`,
          403,
          'FORBIDDEN_STATUS_TRANSITION'
        );
      }
      task.status = updates.status;
    }

    if (updates.checklist !== undefined) {
      if (updates.checklist.length !== task.checklist.length) {
        throw new AppError(
          'Members can only toggle existing checklist items',
          403,
          'FORBIDDEN'
        );
      }
      task.checklist.forEach((existing, idx) => {
        existing.completed = Boolean(updates.checklist[idx].completed);
      });
    }
  } else {
    const nextStart =
      updates.startDate !== undefined ? updates.startDate : task.startDate;
    const nextDue = updates.dueDate !== undefined ? updates.dueDate : task.dueDate;
    validateDateRange(nextStart, nextDue);

    if (updates.assigneeId !== undefined) {
      assertAssigneeInProject(project, updates.assigneeId);
      task.assigneeId = updates.assigneeId;
    }
    if (updates.title !== undefined) task.title = updates.title;
    if (updates.description !== undefined) task.description = updates.description;
    if (updates.type !== undefined) task.type = updates.type;
    if (updates.status !== undefined) task.status = updates.status;
    if (updates.priority !== undefined) task.priority = updates.priority;
    if (updates.startDate !== undefined) task.startDate = updates.startDate;
    if (updates.dueDate !== undefined) task.dueDate = updates.dueDate;
    if (updates.labels !== undefined) task.labels = updates.labels;
    if (updates.checklist !== undefined) {
      task.checklist = updates.checklist.map((item) => ({
        title: item.title,
        completed: Boolean(item.completed),
      }));
    }
  }

  task.version += 1;
  await task.save();
  const dto = toTaskDTO(task);

  const nextAssigneeId = task.assigneeId ? task.assigneeId.toString() : null;
  let action = 'task.updated';
  if (dto.status !== prevStatus) action = 'task.status_changed';
  else if (nextAssigneeId !== prevAssigneeId) action = 'task.reassigned';
  else if (dto.priority !== prevPriority) action = 'task.priority_changed';

  await logActivity({
    workspaceId: task.workspaceId,
    projectId: task.projectId,
    taskId: task._id,
    actorId: userId,
    entityType: 'task',
    entityId: task._id,
    action,
    metadata: {
      key: task.key,
      ...(dto.status !== prevStatus ? { from: prevStatus, to: dto.status } : {}),
    },
  });

  if (nextAssigneeId && nextAssigneeId !== prevAssigneeId) {
    await createNotifications([
      {
        recipientId: nextAssigneeId,
        workspaceId: task.workspaceId,
        projectId: task.projectId,
        taskId: task._id,
        actorId: userId,
        type: prevAssigneeId ? 'task_reassigned' : 'task_assigned',
        entityType: 'task',
        entityId: task._id,
        title: `Assigned to ${task.key}`,
        message: `You were assigned to ${task.key}: ${task.title}`,
      },
    ]);
  }

  emitToRoom(`project:${task.projectId.toString()}`, 'task:updated', {
    task: dto,
  });

  return { task: dto };
}

export async function toggleChecklistItem(
  task,
  project,
  isProjectManager,
  userId,
  itemId,
  completed
) {
  if (project.status === 'Archived') {
    throw new AppError(
      'Cannot modify tasks in an archived project',
      400,
      'PROJECT_ARCHIVED'
    );
  }

  if (
    !isProjectManager &&
    (!task.assigneeId || task.assigneeId.toString() !== userId.toString())
  ) {
    throw new AppError(
      'You do not have permission to update this checklist',
      403,
      'FORBIDDEN'
    );
  }

  const item = task.checklist.id(itemId);
  if (!item) {
    throw new AppError('Checklist item not found', 404, 'CHECKLIST_ITEM_NOT_FOUND');
  }

  item.completed = completed;
  task.version += 1;
  await task.save();
  const dto = toTaskDTO(task);

  await logActivity({
    workspaceId: task.workspaceId,
    projectId: task.projectId,
    taskId: task._id,
    actorId: userId,
    entityType: 'task',
    entityId: task._id,
    action: 'task.checklist_updated',
    metadata: { key: task.key, itemTitle: item.title, completed },
  });

  emitToRoom(`project:${task.projectId.toString()}`, 'task:updated', {
    task: dto,
  });

  return { task: dto };
}

export async function deleteTask(task, project, isProjectManager, actorId = null) {
  if (!isProjectManager) {
    throw new AppError(
      'Members do not have permission to delete tasks',
      403,
      'FORBIDDEN'
    );
  }

  if (project.status === 'Archived') {
    throw new AppError(
      'Cannot delete tasks in an archived project',
      400,
      'PROJECT_ARCHIVED'
    );
  }

  await cleanupAttachmentsByFilter({ taskId: task._id, workspaceId: project.workspaceId });
  await Comment.deleteMany({ taskId: task._id, workspaceId: project.workspaceId });
  await Task.deleteOne({ _id: task._id, workspaceId: project.workspaceId });

  if (actorId) {
    await logActivity({
      workspaceId: project.workspaceId,
      projectId: project._id,
      taskId: task._id,
      actorId,
      entityType: 'task',
      entityId: task._id,
      action: 'task.deleted',
      metadata: { key: task.key, title: task.title },
    });
  }

  emitToRoom(`project:${project._id.toString()}`, 'task:deleted', {
    taskId: task._id.toString(),
    projectId: project._id.toString(),
  });

  return { message: 'Task deleted successfully' };
}
