/** `patients` collection - keyed by patientId (PAT001, ...). */
import { createRepository } from './baseRepository.js';

export const patientRepository = createRepository('patients');
