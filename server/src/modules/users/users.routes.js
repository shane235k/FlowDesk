import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as usersController from './users.controller.js';
import { changePasswordSchema, updateProfileSchema } from './users.schema.js';

const router = Router();

router.use(requireAuth);

router.get('/me', usersController.getMe);
router.patch('/me', validate(updateProfileSchema), usersController.updateMe);
router.patch(
  '/me/password',
  validate(changePasswordSchema),
  usersController.updatePassword
);

export default router;
