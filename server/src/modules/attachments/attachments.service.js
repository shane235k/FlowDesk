import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import { getUploadRootDir } from '../../middleware/upload.middleware.js';
import { emitToRoom } from '../../realtime/emitter.js';
import { logActivity } from '../activity/activity.service.js';
import Attachment, { toAttachmentDTO } from './attachment.model.js';

async function safeUnlink(filePath) {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch {
    // Ignore missing files during cleanup
  }
}

function resolveSafeAttachmentPath(workspaceId, storageName) {
  const safeBaseDir = path.resolve(getUploadRootDir(), workspaceId.toString());
  const fileNameOnly = path.basename(storageName);
  const fullPath = path.resolve(safeBaseDir, fileNameOnly);
  if (!fullPath.startsWith(`${safeBaseDir}${path.sep}`)) {
    throw new AppError('Invalid attachment path', 400, 'INVALID_PATH');
  }
  return fullPath;
}

async function verifyMagicBytes(filePath, mimeType) {
  let handle;
  try {
    handle = await fs.open(filePath, 'r');
    const buf = Buffer.alloc(12);
    const { bytesRead } = await handle.read(buf, 0, 12, 0);
    if (bytesRead === 0) return false;

    if (mimeType === 'application/pdf') {
      return buf.subarray(0, 4).toString('ascii') === '%PDF';
    }
    if (mimeType === 'image/png') {
      return (
        bytesRead >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47
      );
    }
    if (mimeType === 'image/jpeg') {
      return bytesRead >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (mimeType === 'image/webp') {
      return (
        bytesRead >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    if (
      mimeType ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimeType ===
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ) {
      return bytesRead >= 2 && buf[0] === 0x50 && buf[1] === 0x4b;
    }
    return true; // text/plain, text/csv
  } finally {
    await handle?.close();
  }
}

export async function listTaskAttachments(task) {
  const items = await Attachment.find({
    workspaceId: task.workspaceId,
    taskId: task._id,
  })
    .populate('uploadedBy', 'name email')
    .sort({ createdAt: -1 });

  return {
    attachments: items.map(toAttachmentDTO),
  };
}

export async function createTaskAttachment(
  task,
  project,
  isProjectManager,
  user,
  file,
  deps = {}
) {
  if (!file) {
    throw new AppError('No file provided', 400, 'FILE_REQUIRED');
  }

  const filePath = file.path;

  if (project.status === 'Archived') {
    await safeUnlink(filePath);
    throw new AppError(
      'Cannot upload attachments to an archived project',
      400,
      'PROJECT_ARCHIVED'
    );
  }

  const isAssignedMember =
    task.assigneeId && task.assigneeId.toString() === user._id.toString();
  if (!isProjectManager && !isAssignedMember) {
    await safeUnlink(filePath);
    throw new AppError(
      'Only managers or the assigned member can upload attachments',
      403,
      'FORBIDDEN'
    );
  }

  const validSignature = await verifyMagicBytes(filePath, file.mimetype);
  if (!validSignature) {
    await safeUnlink(filePath);
    throw new AppError(
      'File content does not match the declared file type',
      400,
      'INVALID_FILE_SIGNATURE'
    );
  }

  const createFn = deps.createAttachment || ((doc) => Attachment.create(doc));
  let attachment;
  try {
    attachment = await createFn({
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task._id,
      uploadedBy: user._id,
      originalName: path.basename(file.originalname || 'attachment').slice(0, 255),
      storageName: file.filename,
      mimeType: file.mimetype,
      size: file.size,
    });
  } catch (err) {
    await safeUnlink(filePath);
    throw err;
  }

  await attachment.populate('uploadedBy', 'name email');
  const dto = toAttachmentDTO(attachment);

  await logActivity({
    workspaceId: task.workspaceId,
    projectId: task.projectId,
    taskId: task._id,
    actorId: user._id,
    entityType: 'task',
    entityId: task._id,
    action: 'task.attachment_uploaded',
    metadata: { key: task.key, filename: dto.originalName },
  });

  emitToRoom(`project:${task.projectId.toString()}`, 'attachment:created', {
    attachment: dto,
  });

  return { attachment: dto };
}

export async function getAttachmentForDownload(task, attachmentId) {
  if (!mongoose.Types.ObjectId.isValid(attachmentId)) {
    throw new AppError('Invalid attachment identifier', 400, 'INVALID_ID');
  }

  const attachment = await Attachment.findOne({
    _id: attachmentId,
    taskId: task._id,
    workspaceId: task.workspaceId,
  }).select('+storageName');

  if (!attachment) {
    throw new AppError('Attachment not found', 404, 'ATTACHMENT_NOT_FOUND');
  }

  const filePath = resolveSafeAttachmentPath(
    attachment.workspaceId,
    attachment.storageName
  );

  try {
    await fs.access(filePath);
  } catch {
    throw new AppError('Attachment file missing on server', 404, 'FILE_NOT_FOUND');
  }

  return { attachment, filePath };
}

export async function deleteTaskAttachment(
  task,
  project,
  isProjectManager,
  user,
  attachmentId
) {
  if (project.status === 'Archived') {
    throw new AppError(
      'Cannot delete attachments in an archived project',
      400,
      'PROJECT_ARCHIVED'
    );
  }

  if (!mongoose.Types.ObjectId.isValid(attachmentId)) {
    throw new AppError('Invalid attachment identifier', 400, 'INVALID_ID');
  }

  const attachment = await Attachment.findOne({
    _id: attachmentId,
    taskId: task._id,
    workspaceId: task.workspaceId,
  }).select('+storageName');

  if (!attachment) {
    throw new AppError('Attachment not found', 404, 'ATTACHMENT_NOT_FOUND');
  }

  const isUploader = attachment.uploadedBy.toString() === user._id.toString();
  if (!isProjectManager && !isUploader) {
    throw new AppError(
      'You do not have permission to delete this attachment',
      403,
      'FORBIDDEN'
    );
  }

  const filePath = resolveSafeAttachmentPath(
    attachment.workspaceId,
    attachment.storageName
  );

  await Attachment.deleteOne({ _id: attachment._id });
  await safeUnlink(filePath);

  await logActivity({
    workspaceId: task.workspaceId,
    projectId: task.projectId,
    taskId: task._id,
    actorId: user._id,
    entityType: 'task',
    entityId: task._id,
    action: 'task.attachment_deleted',
    metadata: { key: task.key, filename: attachment.originalName },
  });

  emitToRoom(`project:${task.projectId.toString()}`, 'attachment:deleted', {
    attachmentId: attachment._id.toString(),
    taskId: task._id.toString(),
    projectId: task.projectId.toString(),
  });

  return { message: 'Attachment deleted successfully' };
}

/**
 * Deletes Attachment records and physical files for a given filter
 * (used when deleting tasks, projects, or workspaces).
 */
export async function cleanupAttachmentsByFilter(filter) {
  const docs = await Attachment.find(filter).select('+storageName').lean();
  if (docs.length === 0) return;

  await Attachment.deleteMany({ _id: { $in: docs.map((d) => d._id) } });
  await Promise.all(
    docs.map((d) => {
      try {
        const p = resolveSafeAttachmentPath(d.workspaceId, d.storageName);
        return safeUnlink(p);
      } catch {
        return Promise.resolve();
      }
    })
  );
}
