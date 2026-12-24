import { Router } from 'express';
import { handleAttachmentUpload } from '../../middleware/upload.middleware.js';
import * as attachmentsController from './attachments.controller.js';

const router = Router({ mergeParams: true });

router.get('/', attachmentsController.list);
router.post('/', handleAttachmentUpload, attachmentsController.upload);
router.get('/:attachmentId/download', attachmentsController.download);
router.delete('/:attachmentId', attachmentsController.remove);

export default router;
