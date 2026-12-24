import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import * as notificationsController from './notifications.controller.js';

const router = Router();

router.use(requireAuth);

router.get('/', notificationsController.listMine);
router.patch('/read-all', notificationsController.markAllRead);
router.patch('/:notificationId/read', notificationsController.markRead);

export default router;
