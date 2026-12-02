/**
 * Side effects that accompany business actions: in-app notifications and the
 * audit trail. They run after the main write has committed and are
 * best-effort: a failure here is logged but never fails the user's action.
 */
import { notificationRepository } from '../repositories/notificationRepository.js';
import { activityLogRepository } from '../repositories/activityLogRepository.js';
import { logger } from '../utils/logger.js';

export async function notify(userId, { title, message, type }) {
  if (!userId) return;
  try {
    await notificationRepository.add({ userId, title, message, type });
  } catch (error) {
    logger.warn(`Could not create notification for ${userId}: ${error?.message}`);
  }
}

/** `auth` is the caller's req.auth (or null for anonymous / system actions). */
export async function logActivity(auth, action, description) {
  try {
    await activityLogRepository.add({
      userId: auth?.uid ?? null,
      userName: auth?.user?.fullName ?? (auth?.email || 'Visitor'),
      userRole: auth?.role ?? 'public',
      action,
      description,
    });
  } catch (error) {
    logger.warn(`Could not write activity log "${action}": ${error?.message}`);
  }
}
