import fs from 'node:fs';
import asyncHandler from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/response.js';
import * as attachmentsService from './attachments.service.js';

export const list = asyncHandler(async (req, res) => {
  const result = await attachmentsService.listTaskAttachments(req.task);
  return sendSuccess(res, result, 200);
});

export const upload = asyncHandler(async (req, res) => {
  const result = await attachmentsService.createTaskAttachment(
    req.task,
    req.project,
    req.isProjectManager,
    req.user,
    req.file
  );
  return sendSuccess(res, result, 201);
});

export const download = asyncHandler(async (req, res) => {
  const { attachment, filePath } =
    await attachmentsService.getAttachmentForDownload(
      req.task,
      req.params.attachmentId
    );

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', attachment.mimeType);
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${encodeURIComponent(attachment.originalName)}"`
  );

  const stream = fs.createReadStream(filePath);
  stream.pipe(res);
});

export const remove = asyncHandler(async (req, res) => {
  const result = await attachmentsService.deleteTaskAttachment(
    req.task,
    req.project,
    req.isProjectManager,
    req.user,
    req.params.attachmentId
  );
  return sendSuccess(res, result, 200);
});
