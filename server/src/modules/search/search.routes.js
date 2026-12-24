import { Router } from 'express';
import { requireWorkspaceMember } from '../../middleware/rbac.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import * as searchController from './search.controller.js';
import { searchQuerySchema } from './search.schema.js';

const router = Router({ mergeParams: true });

router.use(requireWorkspaceMember);
router.get('/', validate(searchQuerySchema, 'query'), searchController.search);

export default router;
