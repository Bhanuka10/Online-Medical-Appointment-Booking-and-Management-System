/** `doctors` collection - keyed by doctorId (DOC001, ...). */
import { createRepository } from './baseRepository.js';

const base = createRepository('doctors');

export const doctorRepository = {
  ...base,

  /** Returns every doctor whose account is ACTIVE (deactivated doctors are skipped). */
  async listActive() {
    return base.findWhere({ accountStatus: 'ACTIVE' });
  },

  /** Returns all doctors that belong to the given specialization (for example SPEC001). */
  async listBySpecialization(specializationId) {
    return base.findWhere({ specializationId });
  },
};