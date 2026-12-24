import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as invitationsController from './invitations.controller.js';
import { acceptInvitationSchema } from './invitations.schema.js';

const router = Router();

router.get('/mine', requireAuth, invitationsController.listMine);
router.post(
  '/accept',
  requireAuth,
  validate(acceptInvitationSchema),
  invitationsController.accept
);
router.post('/:invitationId/accept', requireAuth, invitationsController.acceptById);
router.post('/:invitationId/decline', requireAuth, invitationsController.declineById);

export default router;
