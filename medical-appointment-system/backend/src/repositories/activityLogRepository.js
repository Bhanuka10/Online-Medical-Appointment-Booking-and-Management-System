/** `activityLogs` collection - append-only audit trail. */
import { createRepository, fromFirestore, now } from './baseRepository.js';

const base = createRepository('activityLogs');

export const activityLogRepository = {
  ...base,

  async add({ userId = null, userName = 'System', userRole = 'system', action, description }, timestamp = now()) {
    const ref = base.collection.doc();
    await ref.set({ logId: ref.id, userId, userName, userRole, action, description, timestamp });
  },

  async listRecent(limit = 100) {
    const snapshot = await base.collection.orderBy('timestamp', 'desc').limit(limit).get();
    return snapshot.docs.map((doc) => fromFirestore(doc.data()));
  },
};
