import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BellOff,
  CalendarCheck,
  CalendarX2,
  CheckCheck,
  CircleCheck,
  CircleX,
  Info,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { Button, Card, EmptyState, ErrorState, PageHeader, Pagination, SkeletonRows, Tabs } from '../../components/common';
import { useNotifications } from '../../context/NotificationContext';
import { usePagination } from '../../hooks/usePagination';
import { cn, formatDateTime, timeAgo } from '../../utils/format';

/** Icon and colour per notification type (types are set by the backend events). */
const TYPE_STYLE = {
  APPOINTMENT_BOOKED: { icon: CalendarCheck, tone: 'bg-primary-50 text-primary-600' },
  APPOINTMENT_REQUEST: { icon: CalendarCheck, tone: 'bg-primary-50 text-primary-600' },
  APPOINTMENT_CONFIRMED: { icon: CircleCheck, tone: 'bg-emerald-50 text-emerald-600' },
  APPOINTMENT_COMPLETED: { icon: CircleCheck, tone: 'bg-emerald-50 text-emerald-600' },
  APPOINTMENT_REJECTED: { icon: CircleX, tone: 'bg-red-50 text-red-600' },
  APPOINTMENT_CANCELLED: { icon: CalendarX2, tone: 'bg-violet-50 text-violet-600' },
  APPOINTMENT_NO_SHOW: { icon: CalendarX2, tone: 'bg-fuchsia-50 text-fuchsia-600' },
  APPOINTMENT_RESCHEDULED: { icon: RotateCcw, tone: 'bg-amber-50 text-amber-600' },
};
const styleOf = (type) => TYPE_STYLE[type] || { icon: Info, tone: 'bg-slate-100 text-slate-600' };

/** Full list of the signed-in user's notifications (SOAP: GetNotifications, MarkNotificationRead). */
export default function NotificationsPage() {
  const { notifications, unreadCount, loading, error, refresh, markRead, markAllRead } = useNotifications();
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  const visible = useMemo(
    () => (filter === 'unread' ? notifications.filter((item) => !item.isRead) : notifications),
    [notifications, filter],
  );
  const pagination = usePagination(visible, 10);

  const reload = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Updates about bookings, confirmations and changes to your appointments."
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} onClick={reload} loading={refreshing}>
              Refresh
            </Button>
            <Button icon={CheckCheck} onClick={markAllRead} disabled={unreadCount === 0}>
              Mark all as read
            </Button>
          </>
        }
      />

      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <Tabs
            value={filter}
            onChange={setFilter}
            tabs={[
              { value: 'all', label: 'All', count: notifications.length },
              { value: 'unread', label: 'Unread', count: unreadCount },
            ]}
          />
          <p className="text-xs text-muted">Refreshed automatically every minute</p>
        </div>

        <div className="px-5 pb-5 sm:px-6">
          {loading ? (
            <SkeletonRows rows={6} />
          ) : error && notifications.length === 0 ? (
            <ErrorState error={error} onRetry={reload} title="Notifications could not be loaded" />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={filter === 'unread' ? BellOff : Bell}
              title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
              description={filter === 'unread' ? 'You are all caught up.' : 'Updates about your appointments will appear here.'}
            />
          ) : (
            <>
              <ul className="divide-y divide-line">
                <AnimatePresence initial={false}>
                  {pagination.pageItems.map((item) => {
                    const { icon: Icon, tone } = styleOf(item.type);
                    return (
                      <motion.li
                        key={item.notificationId}
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className={cn('-mx-5 flex gap-4 px-5 py-4 sm:-mx-6 sm:px-6', !item.isRead && 'bg-primary-50/40')}
                      >
                        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tone)}>
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                            <p className={cn('text-sm text-ink', item.isRead ? 'font-medium' : 'font-semibold')}>
                              {item.title}
                              {!item.isRead ? (
                                <span className="ml-2 inline-block h-2 w-2 rounded-full bg-primary-600 align-middle" aria-label="unread" />
                              ) : null}
                            </p>
                            <time className="text-xs text-muted" dateTime={item.createdAt} title={formatDateTime(item.createdAt)}>
                              {timeAgo(item.createdAt)}
                            </time>
                          </div>
                          <p className="mt-1 text-sm leading-relaxed text-slate-600">{item.message}</p>
                          {!item.isRead ? (
                            <button
                              type="button"
                              onClick={() => markRead(item.notificationId)}
                              className="mt-2 text-xs font-semibold text-primary-600 hover:text-primary-700"
                            >
                              Mark as read
                            </button>
                          ) : null}
                        </div>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
              <Pagination {...pagination} onChange={pagination.setPage} />
            </>
          )}
        </div>
      </Card>
    </>
  );
}
