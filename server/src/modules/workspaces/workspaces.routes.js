import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import {
  requireWorkspaceMember,
  requireWorkspaceRole,
} from '../../middleware/rbac.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import membershipsRoutes from '../memberships/memberships.routes.js';
import invitationsRoutes from '../invitations/invitations.routes.js';
import projectsRoutes from '../projects/projects.routes.js';
import tasksWorkspaceRoutes from '../tasks/tasks.workspace.routes.js';
import activityRoutes from '../activity/activity.routes.js';
import analyticsRoutes from '../analytics/analytics.routes.js';
import searchRoutes from '../search/search.routes.js';
import * as workspacesController from './workspaces.controller.js';
import {
  createWorkspaceSchema,
  deleteWorkspaceSchema,
  transferOwnershipSchema,
  updateWorkspaceSchema,
} from './workspaces.schema.js';

const router = Router();

router.use(requireAuth);

router.get('/', workspacesController.listMine);
router.post('/', validate(createWorkspaceSchema), workspacesController.create);

router.get('/:workspaceId', requireWorkspaceMember, workspacesController.getOne);
router.patch(
  '/:workspaceId',
  requireWorkspaceMember,
  requireWorkspaceRole('Owner', 'Admin'),
  validate(updateWorkspaceSchema),
  workspacesController.update
);
router.post(
  '/:workspaceId/transfer-ownership',
  requireWorkspaceMember,
  requireWorkspaceRole('Owner'),
  validate(transferOwnershipSchema),
  workspacesController.transfer
);
router.delete(
  '/:workspaceId',
  requireWorkspaceMember,
  requireWorkspaceRole('Owner'),
  validate(deleteWorkspaceSchema),
  workspacesController.remove
);

router.use('/:workspaceId/members', membershipsRoutes);
router.use('/:workspaceId/invitations', invitationsRoutes);
router.use('/:workspaceId/projects', projectsRoutes);
router.use('/:workspaceId/tasks', tasksWorkspaceRoutes);
router.use('/:workspaceId/activity', activityRoutes);
router.use('/:workspaceId/analytics', analyticsRoutes);
router.use('/:workspaceId/search', searchRoutes);

export default router;
