import {
  listPublishedEvents,
  createNewEvent,
  updateExistingEvent,
  cancelExistingEvent
} from '../services/events.service.js';

const handleControllerError = (res, error) => {
  const statusCode = error.status || 500;
  return res.status(statusCode).json({
    status: 'error',
    message: error.message || 'Error interno del servidor'
  });
};

export const getEvents = async (req, res) => {
  try {
    const events = await listPublishedEvents();
    return res.status(200).json({
      status: 'success',
      payload: events
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

export const createEvent = async (req, res) => {
  try {
    const newEvent = await createNewEvent(req.body, req.user);
    return res.status(201).json({
      status: 'success',
      payload: newEvent
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

export const updateEvent = async (req, res) => {
  try {
    const updatedEvent = await updateExistingEvent(req.params.eid, req.body, req.user);
    return res.status(200).json({
      status: 'success',
      payload: updatedEvent
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};

export const cancelEvent = async (req, res) => {
  try {
    const cancelledEvent = await cancelExistingEvent(req.params.eid, req.user);
    return res.status(200).json({
      status: 'success',
      payload: cancelledEvent
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};
