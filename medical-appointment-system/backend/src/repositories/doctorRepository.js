/** `doctors` collection - keyed by doctorId (DOC001, ...). */
import { createRepository } from './baseRepository.js';

const base = createRepository('doctors');

export const doctorRepository = {
  ...base,

  async listActive() {
    return base.findWhere({ accountStatus: 'ACTIVE' });
  },

  async listBySpecialization(specializationId) {
    return base.findWhere({ specializationId });
  },
};
