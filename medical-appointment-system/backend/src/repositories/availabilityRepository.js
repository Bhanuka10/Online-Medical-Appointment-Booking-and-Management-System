/** `doctorAvailability` collection - one document per doctor, keyed by doctorId. */
import { createRepository } from './baseRepository.js';

export const availabilityRepository = createRepository('doctorAvailability');

export const availabilityIdFor = (doctorId) => `AVL-${doctorId}`;

/** Schedule given to a newly created doctor until they configure their own. */
export const defaultAvailability = (doctorId) => ({
  availabilityId: availabilityIdFor(doctorId),
  doctorId,
  workingDays: ['MON', 'TUE', 'WED', 'THU', 'FRI'],
  startTime: '09:00',
  endTime: '17:00',
  appointmentDuration: 30,
  breaks: [{ startTime: '12:30', endTime: '13:30', label: 'Lunch break' }],
  blockedDates: [],
});
