import Project from '../projects/project.model.js';
import { emitToRoom } from '../../realtime/emitter.js';
import ActivityLog, { toActivityDTO } from './activity.model.js';

/**
 * Persists an activity record and emits a realtime activity event strictly after DB write.
 */
export async function logActivity({
  workspaceId,
  projectId = null,
  taskId = null,
  actorId,
  entityType,
  entityId,
  action,
  metadata = {},
}) {
  const doc = await ActivityLog.create({
    workspaceId,
    projectId,
    taskId,
    actorId,
    entityType,
    entityId,
    action,
    metadata,
  });

  await doc.populate('actorId', 'name email avatarUrl');
  const dto = toActivityDTO(doc);

  if (projectId) {
    emitToRoom(`project:${projectId.toString()}`, 'activity:created', { activity: dto });
  } else {
    emitToRoom(`workspace:${workspaceId.toString()}`, 'activity:created', { activity: dto });
  }

  return dto;
}

export async function listWorkspaceActivity(
  workspaceId,
  workspaceRole,
  userId,
  { page = 1, limit = 20 } = {}
) {
  const filter = { workspaceId };

  if (workspaceRole !== 'Owner' && workspaceRole !== 'Admin') {
    const accessibleProjects = await Project.find({
      workspaceId,
      $or: [{ managerId: userId }, { memberIds: userId }],
    })
      .select('_id')
      .lean();
    const projectIds = accessibleProjects.map((p) => p._id);
    filter.$or = [{ projectId: null }, { projectId: { $in: projectIds } }];
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    ActivityLog.find(filter)
      .populate('actorId', 'name email avatarUrl')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit),
    ActivityLog.countDocuments(filter),
  ]);

  return {
    activities: items.map(toActivityDTO),
    pagination: { page: safePage, limit: safeLimit, total },
  };
}

export async function listProjectActivity(project, { page = 1, limit = 20 } = {}) {
  const filter = {
    workspaceId: project.workspaceId,
    projectId: project._id,
  };

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    ActivityLog.find(filter)
      .populate('actorId', 'name email avatarUrl')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit),
    ActivityLog.countDocuments(filter),
  ]);

  return {
    activities: items.map(toActivityDTO),
    pagination: { page: safePage, limit: safeLimit, total },
  };
}

export async function listTaskActivity(task, { page = 1, limit = 20 } = {}) {
  const filter = {
    workspaceId: task.workspaceId,
    taskId: task._id,
  };

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    ActivityLog.find(filter)
      .populate('actorId', 'name email avatarUrl')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit),
    ActivityLog.countDocuments(filter),
  ]);

  return {
    activities: items.map(toActivityDTO),
    pagination: { page: safePage, limit: safeLimit, total },
  };
}
