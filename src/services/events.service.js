import mongoose from 'mongoose';
import {
  getPublishedEvents,
  getEventById,
  saveEvent,
  modifyEvent
} from '../repositories/events.repository.js';

const VALID_STATUSES = ['draft', 'published', 'cancelled', 'finished'];
const ALLOWED_UPDATE_FIELDS = [
  'title',
  'description',
  'category',
  'date',
  'location',
  'capacity',
  'price',
  'status'
];

const createHttpError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const formatEvent = (event) => ({
  id: String(event._id),
  title: event.title,
  description: event.description,
  category: event.category,
  date: event.date,
  location: event.location,
  capacity: event.capacity,
  price: event.price,
  status: event.status,
  organizer: event.organizer ? String(event.organizer) : null
});

const validateEventFields = ({ date, capacity, price, status }) => {
  if (date !== undefined) {
    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) {
      throw createHttpError(400, 'La fecha del evento no es válida');
    }
  }

  if (capacity !== undefined) {
    const numericCapacity = Number(capacity);
    if (!Number.isFinite(numericCapacity) || numericCapacity < 1) {
      throw createHttpError(400, 'La capacidad debe ser mayor o igual a 1');
    }
  }

  if (price !== undefined) {
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      throw createHttpError(400, 'El precio debe ser un número mayor o igual a 0');
    }
  }

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    throw createHttpError(400, 'El estado del evento no es válido');
  }
};

const getOwnedEventOrFail = async (eventId, user) => {
  if (!mongoose.isValidObjectId(eventId)) {
    throw createHttpError(400, 'ID de evento inválido');
  }

  const event = await getEventById(eventId);
  if (!event) {
    throw createHttpError(404, 'Evento no encontrado');
  }

  // Solo el administrador o el organizador dueño del evento pueden modificarlo/cancelarlo
  if (user.role !== 'admin' && String(event.organizer) !== String(user.id)) {
    throw createHttpError(403, 'No tenés permisos para modificar este evento');
  }

  return event;
};

export const listPublishedEvents = async () => {
  const events = await getPublishedEvents();
  return events.map(formatEvent);
};

export const createNewEvent = async (eventData = {}, user) => {
  const { title, description, category, date, location, capacity, price, status } = eventData;

  if (
    !title ||
    !description ||
    !category ||
    !date ||
    !location ||
    capacity === undefined ||
    capacity === null
  ) {
    throw createHttpError(400, 'Faltan campos obligatorios');
  }

  validateEventFields({ date, capacity, price, status });

  const newEvent = await saveEvent({
    title,
    description,
    category,
    date: new Date(date),
    location,
    capacity: Number(capacity),
    price: price !== undefined ? Number(price) : 0,
    ...(status !== undefined && { status }),
    organizer: user.id
  });

  return formatEvent(newEvent);
};

export const updateExistingEvent = async (eventId, updateData = {}, user) => {
  await getOwnedEventOrFail(eventId, user);

  const allowedUpdates = {};
  for (const field of ALLOWED_UPDATE_FIELDS) {
    if (updateData[field] !== undefined) {
      allowedUpdates[field] = updateData[field];
    }
  }

  if (Object.keys(allowedUpdates).length === 0) {
    throw createHttpError(400, 'No se enviaron campos válidos para actualizar');
  }

  validateEventFields(allowedUpdates);

  if (allowedUpdates.date !== undefined) {
    allowedUpdates.date = new Date(allowedUpdates.date);
  }
  if (allowedUpdates.capacity !== undefined) {
    allowedUpdates.capacity = Number(allowedUpdates.capacity);
  }
  if (allowedUpdates.price !== undefined) {
    allowedUpdates.price = Number(allowedUpdates.price);
  }

  const updatedEvent = await modifyEvent(eventId, allowedUpdates);
  return formatEvent(updatedEvent);
};

export const cancelExistingEvent = async (eventId, user) => {
  await getOwnedEventOrFail(eventId, user);

  const cancelledEvent = await modifyEvent(eventId, { status: 'cancelled' });
  return formatEvent(cancelledEvent);
};
