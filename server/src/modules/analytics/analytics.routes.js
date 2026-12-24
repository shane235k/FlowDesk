import { Router } from 'express';
import {
  requireProjectAccess,
  requireWorkspaceMember,
} from '../../middleware/rbac.middleware.js';
import * as analyticsController from './analytics.controller.js';

const router = Router({ mergeParams: true });

router.use(requireWorkspaceMember);

router.get('/dashboard', analyticsController.dashboard);
router.get('/workspace', analyticsController.workspace);
router.get(
  '/projects/:projectId',
  requireProjectAccess(),
  analyticsController.project
);

export default router;
