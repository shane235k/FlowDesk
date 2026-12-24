import { Router } from 'express';
import {
  requireProjectAccess,
  requireWorkspaceMember,
} from '../../middleware/rbac.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as tasksController from './tasks.controller.js';
import { createTaskSchema } from './tasks.schema.js';

const router = Router({ mergeParams: true });

router.use(requireWorkspaceMember, requireProjectAccess());

router.get('/', tasksController.listByProject);
router.post('/', validate(createTaskSchema), tasksController.create);

export default router;
