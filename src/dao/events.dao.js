import { Event } from '../models/Event.js';

export const findPublishedEvents = async () => {
  return Event.find({ status: 'published' });
};

export const findEventById = async (eventId) => {
  return Event.findById(eventId);
};

export const createEvent = async (eventData) => {
  return Event.create(eventData);
};

export const updateEventById = async (eventId, updateData) => {
  return Event.findByIdAndUpdate(eventId, updateData, {
    new: true,
    runValidators: true
  });
};
