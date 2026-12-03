/** `patients` collection - keyed by patientId (PAT001, ...). */
import { createRepository } from './baseRepository.js';

/*
 * Uses the shared repository methods from baseRepository.js:
 * get, getMany, list, findWhere, create, set, update and remove.
 */
export const patientRepository = createRepository('patients');