import { Router } from 'express';
import {
  requireWorkspaceMember,
  requireWorkspaceRole,
} from '../../middleware/rbac.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as invitationsController from './invitations.controller.js';
import { createInvitationSchema } from './invitations.schema.js';

const router = Router({ mergeParams: true });

router.use(requireWorkspaceMember, requireWorkspaceRole('Owner', 'Admin'));

router.get('/suggestions', invitationsController.suggestions);
router.get('/', invitationsController.list);
router.post('/', validate(createInvitationSchema), invitationsController.create);
router.delete('/:invitationId', invitationsController.revoke);

export default router;
