import { Router } from 'express';
import { requireWorkspaceMember } from '../../middleware/rbac.middleware.js';
import * as activityController from './activity.controller.js';

const router = Router({ mergeParams: true });

router.use(requireWorkspaceMember);
router.get('/', activityController.listWorkspace);

export default router;
