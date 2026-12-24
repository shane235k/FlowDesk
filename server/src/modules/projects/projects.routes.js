import { Router } from 'express';
import {
  requireProjectAccess,
  requireWorkspaceMember,
} from '../../middleware/rbac.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import tasksRoutes from '../tasks/tasks.routes.js';
import * as activityController from '../activity/activity.controller.js';
import * as projectsController from './projects.controller.js';
import {
  addProjectMemberSchema,
  changeProjectManagerSchema,
  createProjectSchema,
  updateProjectSchema,
} from './projects.schema.js';

const router = Router({ mergeParams: true });

router.use(requireWorkspaceMember);

router.get('/', projectsController.list);
router.post('/', validate(createProjectSchema), projectsController.create);

router.get('/:projectId', requireProjectAccess(), projectsController.getOne);
router.patch(
  '/:projectId',
  requireProjectAccess({ manageOnly: true }),
  validate(updateProjectSchema),
  projectsController.update
);
router.post(
  '/:projectId/archive',
  requireProjectAccess({ manageOnly: true }),
  projectsController.archive
);
router.post(
  '/:projectId/restore',
  requireProjectAccess({ manageOnly: true }),
  projectsController.restore
);
router.delete(
  '/:projectId',
  requireProjectAccess({ manageOnly: true }),
  projectsController.remove
);

router.get(
  '/:projectId/members',
  requireProjectAccess(),
  projectsController.listMembers
);
router.post(
  '/:projectId/members',
  requireProjectAccess({ manageOnly: true }),
  validate(addProjectMemberSchema),
  projectsController.addMember
);
router.delete(
  '/:projectId/members/:userId',
  requireProjectAccess({ manageOnly: true }),
  projectsController.removeMember
);
router.patch(
  '/:projectId/manager',
  requireProjectAccess({ manageOnly: true }),
  validate(changeProjectManagerSchema),
  projectsController.changeManager
);

router.get(
  '/:projectId/activity',
  requireProjectAccess(),
  activityController.listProject
);

router.use('/:projectId/tasks', tasksRoutes);

export default router;
