import mongoose from 'mongoose';

export const ACTIVITY_ENTITY_TYPES = [
  'workspace',
  'project',
  'task',
  'comment',
  'member',
  'invitation',
];

const activityLogSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    entityType: {
      type: String,
      enum: ACTIVITY_ENTITY_TYPES,
      required: true,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

activityLogSchema.index({ workspaceId: 1, createdAt: -1 });
activityLogSchema.index({ projectId: 1, createdAt: -1 });
activityLogSchema.index({ taskId: 1, createdAt: -1 });

export function toActivityDTO(entry) {
  const actor = entry.actorId && entry.actorId.email ? entry.actorId : null;
  return {
    id: entry._id.toString(),
    workspaceId: entry.workspaceId.toString(),
    projectId: entry.projectId ? entry.projectId.toString() : null,
    taskId: entry.taskId ? entry.taskId.toString() : null,
    actorId: actor ? actor._id.toString() : entry.actorId.toString(),
    actor: actor
      ? {
          id: actor._id.toString(),
          name: actor.name,
          email: actor.email,
          avatarUrl: actor.avatarUrl || '',
        }
      : null,
    entityType: entry.entityType,
    entityId: entry.entityId.toString(),
    action: entry.action,
    metadata: entry.metadata || {},
    createdAt: entry.createdAt,
  };
}

const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
export default ActivityLog;
