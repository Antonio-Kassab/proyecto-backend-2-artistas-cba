import { Router } from 'express';
import {
  getEvents,
  createEvent,
  updateEvent,
  cancelEvent
} from '../controllers/events.controller.js';
import { passportCall } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/authorize.middleware.js';

const router = Router();

// Lectura pública de eventos publicados (accesible para user, organizer y admin)
router.get('/', getEvents);

// Crear, modificar y cancelar eventos: requiere sesión válida y rol organizer o admin
router.post('/', passportCall('current'), authorizeRoles('organizer', 'admin'), createEvent);
router.put('/:eid', passportCall('current'), authorizeRoles('organizer', 'admin'), updateEvent);
router.patch(
  '/:eid/cancel',
  passportCall('current'),
  authorizeRoles('organizer', 'admin'),
  cancelEvent
);

export default router;
