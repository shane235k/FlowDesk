import { Router } from 'express';
import { requireWorkspaceMember } from '../../middleware/rbac.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import commentsRoutes from '../comments/comments.routes.js';
import attachmentsRoutes from '../attachments/attachments.routes.js';
import * as activityController from '../activity/activity.controller.js';
import * as tasksController from './tasks.controller.js';
import {
  toggleChecklistItemSchema,
  updateTaskSchema,
} from './tasks.schema.js';

const router = Router({ mergeParams: true });

router.use(requireWorkspaceMember);

router.get('/my', tasksController.listMine);
router.get('/:taskId', tasksController.loadTaskContext, tasksController.getOne);
router.patch(
  '/:taskId',
  tasksController.loadTaskContext,
  validate(updateTaskSchema),
  tasksController.update
);
router.patch(
  '/:taskId/checklist/:itemId',
  tasksController.loadTaskContext,
  validate(toggleChecklistItemSchema),
  tasksController.toggleChecklist
);
router.delete('/:taskId', tasksController.loadTaskContext, tasksController.remove);
router.get('/:taskId/activity', tasksController.loadTaskContext, activityController.listTask);
router.use('/:taskId/comments', tasksController.loadTaskContext, commentsRoutes);
router.use('/:taskId/attachments', tasksController.loadTaskContext, attachmentsRoutes);

export default router;
