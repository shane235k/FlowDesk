import { Router } from 'express';
import {
  requireWorkspaceMember,
  requireWorkspaceRole,
} from '../../middleware/rbac.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as membershipsController from './memberships.controller.js';
import { updateMemberRoleSchema } from './memberships.schema.js';

const router = Router({ mergeParams: true });

router.use(requireWorkspaceMember);

router.get('/', membershipsController.list);
router.post('/leave', membershipsController.leave);
router.patch(
  '/:memberId/role',
  requireWorkspaceRole('Owner', 'Admin'),
  validate(updateMemberRoleSchema),
  membershipsController.updateRole
);
router.delete(
  '/:memberId',
  requireWorkspaceRole('Owner', 'Admin'),
  membershipsController.remove
);

export default router;
