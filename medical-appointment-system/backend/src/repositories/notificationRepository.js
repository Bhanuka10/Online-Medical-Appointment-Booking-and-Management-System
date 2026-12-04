/** `notifications` collection - auto-generated ids, each belongs to one user (userId = Firebase uid). */
import { createRepository, db, fromFirestore, now } from './baseRepository.js';

const base = createRepository('notifications');
const MAX_RETURNED = 100;

export const notificationRepository = {
  ...base,

  /** Saves a new unread notification for one user and returns it. */
  async add({ userId, title, message, type = 'SYSTEM' }, createdAt = now()) {
    const ref = base.collection.doc();

    const notification = {
      notificationId: ref.id,
      userId,
      title,
      message,
      type,
      isRead: false,
      createdAt,
    };

    await ref.set(notification);
    return fromFirestore(notification);
  },

  /** Newest first. Sorted in memory so no composite index is required. */
  async listForUser(userId) {
    const items = await base.findWhere({ userId });

    return items
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, MAX_RETURNED);
  },

  /** Marks every unread notification of the user as read and returns how many were changed. */
  async markAllRead(userId) {
    const snapshot = await base.collection
      .where('userId', '==', userId)
      .where('isRead', '==', false)
      .get();

    if (snapshot.empty) return 0;

    const batch = db.batch();

    snapshot.docs.forEach((doc) =>
      batch.update(doc.ref, { isRead: true })
    );

    await batch.commit();

    return snapshot.size;
  },
};