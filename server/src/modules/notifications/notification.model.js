import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      default: null,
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
      default: null,
    },
    type: {
      type: String,
      required: true,
      trim: true,
    },
    entityType: {
      type: String,
      default: null,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    dedupeKey: {
      type: String,
      default: undefined,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

notificationSchema.index({ recipientId: 1, workspaceId: 1, readAt: 1, createdAt: -1 });
notificationSchema.index({ recipientId: 1, createdAt: -1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

export function toNotificationDTO(n) {
  const actor = n.actorId && n.actorId.email ? n.actorId : null;
  return {
    id: n._id.toString(),
    recipientId: n.recipientId.toString(),
    workspaceId: n.workspaceId ? n.workspaceId.toString() : null,
    projectId: n.projectId ? n.projectId.toString() : null,
    taskId: n.taskId ? n.taskId.toString() : null,
    actorId: actor ? actor._id.toString() : n.actorId ? n.actorId.toString() : null,
    actor: actor
      ? {
          id: actor._id.toString(),
          name: actor.name,
          email: actor.email,
          avatarUrl: actor.avatarUrl || '',
        }
      : null,
    type: n.type,
    entityType: n.entityType || null,
    entityId: n.entityId ? n.entityId.toString() : null,
    title: n.title,
    message: n.message,
    readAt: n.readAt,
    isRead: Boolean(n.readAt),
    createdAt: n.createdAt,
  };
}

const Notification = mongoose.model('Notification', notificationSchema);
export default Notification;
