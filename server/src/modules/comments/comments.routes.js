import { Router } from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import * as commentsController from './comments.controller.js';
import { commentBodySchema } from './comments.schema.js';

const router = Router({ mergeParams: true });

router.get('/', commentsController.list);
router.post('/', validate(commentBodySchema), commentsController.create);
router.patch('/:commentId', validate(commentBodySchema), commentsController.update);
router.delete('/:commentId', commentsController.remove);

export default router;
