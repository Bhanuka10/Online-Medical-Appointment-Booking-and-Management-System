/**
 * Notifications of the signed-in user, shared by the bell in the top bar, the
 * sidebar badge and the notifications page. Refreshed every 60 seconds and
 * whenever the browser tab becomes visible again.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supportApi } from '../services/api';
import { useAuth } from '../hooks/useAuth';

const NotificationContext = createContext(null);
const REFRESH_INTERVAL_MS = 60000;

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [state, setState] = useState({ notifications: [], unreadCount: 0, loading: true, error: null });

  const refresh = useCallback(async () => {
    try {
      const response = await supportApi.notifications();
      setState({ notifications: response.notifications, unreadCount: response.unreadCount, loading: false, error: null });
    } catch (error) {
      setState((previous) => ({ ...previous, loading: false, error }));
    }
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, REFRESH_INTERVAL_MS);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user, refresh]);

  const markRead = useCallback(async (notificationId) => {
    // Update the screen immediately; the server call confirms it.
    setState((previous) => {
      const target = previous.notifications.find((item) => item.notificationId === notificationId);
      if (!target || target.isRead) return previous;
      return {
        ...previous,
        unreadCount: Math.max(0, previous.unreadCount - 1),
        notifications: previous.notifications.map((item) =>
          item.notificationId === notificationId ? { ...item, isRead: true } : item,
        ),
      };
    });
    try {
      await supportApi.markNotificationRead(notificationId);
    } catch {
      refresh();
    }
  }, [refresh]);

  const markAllRead = useCallback(async () => {
    setState((previous) => ({
      ...previous,
      unreadCount: 0,
      notifications: previous.notifications.map((item) => ({ ...item, isRead: true })),
    }));
    try {
      await supportApi.markAllNotificationsRead();
    } catch {
      refresh();
    }
  }, [refresh]);

  const value = useMemo(() => ({ ...state, refresh, markRead, markAllRead }), [state, refresh, markRead, markAllRead]);
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

/** { notifications, unreadCount, loading, error, refresh(), markRead(id), markAllRead() } */
export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used inside <NotificationProvider>');
  return context;
}
