import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CircleCheck,
  ClipboardList,
  Clock,
  Hourglass,
  Search,
  Stethoscope,
} from 'lucide-react';
import {
  Avatar,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  SkeletonRows,
  StatCard,
  StatusBadge,
} from '../../components/common';
import { patientApi } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useNotifications } from '../../context/NotificationContext';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { cn, formatDate, formatTimeRange, relativeDay, timeAgo, todayInZone } from '../../utils/format';

const QUICK_ACTIONS = [
  { to: '/patient/book', icon: CalendarPlus, title: 'Book an appointment', text: 'Choose a doctor, a date and a free time slot.' },
  { to: '/patient/doctors', icon: Search, title: 'Find doctors', text: 'Browse specialists by name or specialization.' },
  { to: '/patient/history', icon: ClipboardList, title: 'Appointment history', text: 'Review your past and closed appointments.' },
];

/** The soonest appointment, shown prominently at the top of the dashboard. */
function NextAppointment({ appointment, loading }) {
  if (loading) return <Skeleton className="h-44 w-full rounded-2xl" />;

  if (!appointment) {
    return (
      <Card className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
            <CalendarDays className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold">No upcoming appointments</h2>
            <p className="mt-0.5 text-sm text-muted">Book a visit with one of our specialists - it takes less than a minute.</p>
          </div>
        </div>
        <Button to="/patient/book" icon={CalendarPlus}>
          Book appointment
        </Button>
      </Card>
    );
  }

  return (
    <motion.section
      className="relative overflow-hidden rounded-2xl bg-primary-700 p-6 text-white shadow-raised sm:p-7"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      aria-label="Your next appointment"
    >
      <div className="absolute -top-20 -right-16 h-56 w-56 rounded-full bg-primary-600" aria-hidden="true" />
      <div className="absolute -right-24 -bottom-28 h-64 w-64 rounded-full bg-primary-800/60" aria-hidden="true" />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-primary-100 uppercase">Your next appointment</p>
          <div className="mt-3 flex items-center gap-4">
            <Avatar name={appointment.doctorName || 'Doctor'} size="lg" square />
            <div className="min-w-0">
              <h2 className="truncate text-xl font-bold text-white sm:text-2xl">{appointment.doctorName || 'Doctor'}</h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-primary-100">
                <Stethoscope className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{appointment.specializationName || 'Consultation'}</span>
              </p>
            </div>
          </div>
          <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary-200" aria-hidden="true" />
              <dt className="sr-only">Date</dt>
              <dd className="font-semibold">
                {relativeDay(appointment.appointmentDate)}
                {['Today', 'Tomorrow'].includes(relativeDay(appointment.appointmentDate)) ? (
                  <span className="ml-1.5 font-normal text-primary-100">({formatDate(appointment.appointmentDate, 'short')})</span>
                ) : null}
              </dd>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary-200" aria-hidden="true" />
              <dt className="sr-only">Time</dt>
              <dd className="font-semibold">{formatTimeRange(appointment.startTime, appointment.endTime)}</dd>
            </div>
          </dl>
        </div>
        <div className="flex flex-col items-start gap-3 lg:items-end">
          <span className="inline-flex rounded-full bg-white">
            <StatusBadge status={appointment.status} />
          </span>
          <p className="max-w-xs text-sm text-primary-100 lg:text-right">
            {appointment.status === 'PENDING'
              ? 'Waiting for the doctor to confirm your request.'
              : 'Confirmed - please arrive 10 minutes early.'}
          </p>
          <Button to="/patient/appointments" variant="white" iconRight={ArrowRight}>
            Manage appointment
          </Button>
        </div>
      </div>
    </motion.section>
  );
}

function UpcomingRow({ appointment }) {
  return (
    <li className="flex items-center gap-4 py-3.5">
      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-primary-50 text-primary-700">
        <span className="text-[11px] leading-none font-semibold uppercase">{formatDate(appointment.appointmentDate, 'dayMonth').split(' ')[1]}</span>
        <span className="font-display text-lg leading-tight font-bold">{Number(appointment.appointmentDate.slice(8))}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink">{appointment.doctorName || 'Doctor'}</p>
        <p className="truncate text-xs text-muted">
          {appointment.specializationName ? `${appointment.specializationName} - ` : ''}
          {relativeDay(appointment.appointmentDate)}, {formatTimeRange(appointment.startTime, appointment.endTime)}
        </p>
      </div>
      <StatusBadge status={appointment.status} />
    </li>
  );
}

function NotificationsPreview() {
  const { notifications, unreadCount, loading, error, refresh, markRead } = useNotifications();
  const latest = notifications.slice(0, 5);

  return (
    <Card>
      <CardHeader
        title="Latest notifications"
        description={unreadCount > 0 ? `${unreadCount} unread` : 'You are all caught up'}
        action={
          <Button to="/patient/notifications" variant="ghost" size="sm" iconRight={ArrowRight}>
            View all
          </Button>
        }
      />
      {loading ? (
        <SkeletonRows rows={3} />
      ) : error && latest.length === 0 ? (
        <ErrorState error={error} onRetry={refresh} title="Notifications could not be loaded" className="py-6" />
      ) : latest.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications yet" description="Updates about your appointments will appear here." className="py-6" />
      ) : (
        <ul className="-mx-2 space-y-1">
          {latest.map((item) => (
            <li key={item.notificationId}>
              <button
                type="button"
                onClick={() => markRead(item.notificationId)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-slate-50',
                  !item.isRead && 'bg-primary-50/50',
                )}
                title={item.isRead ? undefined : 'Mark as read'}
              >
                <span
                  className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', item.isRead ? 'bg-slate-200' : 'bg-primary-600')}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-sm text-ink', item.isRead ? 'font-medium' : 'font-semibold')}>
                    {item.title}
                    {!item.isRead ? <span className="sr-only"> (unread)</span> : null}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-xs text-slate-600">{item.message}</span>
                  <span className="mt-1 block text-xs text-muted">{timeAgo(item.createdAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function PatientOverviewPage() {
  const { user } = useAuth();
  const upcoming = useSoapQuery(() => patientApi.upcomingAppointments(), []);
  const history = useSoapQuery(() => patientApi.appointmentHistory(), []);

  const upcomingList = upcoming.data?.appointments || [];
  const historyList = history.data?.appointments || [];
  const next = upcomingList[0];
  const firstName = (user?.fullName || '').trim().split(/\s+/)[0] || 'there';

  const stats = [
    { label: 'Upcoming appointments', value: upcomingList.length, icon: CalendarClock, tone: 'blue', loading: upcoming.loading },
    {
      label: 'Awaiting confirmation',
      value: upcomingList.filter((item) => item.status === 'PENDING').length,
      icon: Hourglass,
      tone: 'amber',
      loading: upcoming.loading,
    },
    {
      label: 'Completed visits',
      value: historyList.filter((item) => item.status === 'COMPLETED').length,
      icon: CircleCheck,
      tone: 'green',
      loading: history.loading,
    },
    {
      label: 'Total appointments',
      value: upcomingList.length + historyList.length,
      icon: ClipboardList,
      tone: 'teal',
      loading: upcoming.loading || history.loading,
    },
  ];

  return (
    <>
      <PageHeader
        title={`Hello, ${firstName}`}
        description={`${formatDate(todayInZone(), 'full')} - here is an overview of your care.`}
        actions={
          <Button to="/patient/book" icon={CalendarPlus}>
            Book appointment
          </Button>
        }
      />

      {upcoming.error ? (
        <Card>
          <ErrorState error={upcoming.error} onRetry={upcoming.refetch} title="Your appointments could not be loaded" />
        </Card>
      ) : (
        <NextAppointment appointment={next} loading={upcoming.loading} />
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} value={upcoming.error || history.error ? '-' : stat.value} />
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader
            title="Upcoming appointments"
            description="Pending requests and confirmed visits"
            action={
              <Button to="/patient/appointments" variant="ghost" size="sm" iconRight={ArrowRight}>
                View all
              </Button>
            }
          />
          {upcoming.loading ? (
            <SkeletonRows rows={4} />
          ) : upcoming.error ? (
            <ErrorState error={upcoming.error} onRetry={upcoming.refetch} className="py-6" />
          ) : upcomingList.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title="Nothing scheduled"
              description="When you book an appointment it will show up here."
              action={
                <Button to="/patient/book" variant="outline" icon={CalendarPlus}>
                  Book appointment
                </Button>
              }
              className="py-6"
            />
          ) : (
            <>
              <ul className="divide-y divide-line">
                {upcomingList.slice(0, 5).map((appointment) => (
                  <UpcomingRow key={appointment.appointmentId} appointment={appointment} />
                ))}
              </ul>
              {upcomingList.length > 5 ? (
                <p className="pt-3 text-xs text-muted">
                  and {upcomingList.length - 5} more -{' '}
                  <Link to="/patient/appointments" className="font-semibold text-primary-600 hover:text-primary-700">
                    see all appointments
                  </Link>
                </p>
              ) : null}
            </>
          )}
        </Card>

        <NotificationsPreview />
      </div>

      <section className="mt-6" aria-labelledby="quick-actions-title">
        <h2 id="quick-actions-title" className="mb-3 text-base font-semibold">
          Quick actions
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_ACTIONS.map(({ to, icon: Icon, title, text }) => (
            <Link
              key={to}
              to={to}
              className="group flex items-start gap-4 rounded-2xl border border-line bg-white p-5 shadow-card transition-shadow hover:shadow-raised"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 transition-colors group-hover:bg-primary-600 group-hover:text-white">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  {title}
                  <ArrowRight className="h-4 w-4 text-primary-600 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                </span>
                <span className="mt-0.5 block text-sm text-muted">{text}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
