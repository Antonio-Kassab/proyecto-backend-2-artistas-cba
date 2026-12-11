import { Router } from 'express';
import { getUsers } from '../controllers/users.controller.js';
import { passportCall } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/authorize.middleware.js';

const router = Router();

router.get('/', passportCall('current'), authorizeRoles('admin'), getUsers);

export default router;
