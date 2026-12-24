import mongoose from 'mongoose';

const attachmentSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    storageName: {
      type: String,
      required: true,
      select: false,
    },
    mimeType: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

attachmentSchema.index({ taskId: 1, createdAt: -1 });
attachmentSchema.index({ workspaceId: 1, projectId: 1 });

export function toAttachmentDTO(att) {
  const uploader =
    att.uploadedBy && att.uploadedBy.email ? att.uploadedBy : null;
  return {
    id: att._id.toString(),
    workspaceId: att.workspaceId.toString(),
    projectId: att.projectId.toString(),
    taskId: att.taskId.toString(),
    uploadedBy: uploader ? uploader._id.toString() : att.uploadedBy.toString(),
    uploader: uploader
      ? {
          id: uploader._id.toString(),
          name: uploader.name,
          email: uploader.email,
        }
      : null,
    originalName: att.originalName,
    mimeType: att.mimeType,
    size: att.size,
    createdAt: att.createdAt,
  };
}

const Attachment = mongoose.model('Attachment', attachmentSchema);
export default Attachment;
