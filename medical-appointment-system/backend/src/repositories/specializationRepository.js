/** `specializations` collection - keyed by specializationId (SPEC001, ...). */
import { createRepository } from './baseRepository.js';

const base = createRepository('specializations');

export const specializationRepository = {
  ...base,

  /** Returns all specializations sorted alphabetically by name (A to Z). */
  async listSorted() {
    const items = await base.list();
    return items.sort((a, b) => a.name.localeCompare(b.name));
  },

  /** Map of specializationId -> specialization, for joining names onto doctors. */
  async asMap() {
    const items = await base.list();
    return new Map(items.map((item) => [item.specializationId, item]));
  },
};