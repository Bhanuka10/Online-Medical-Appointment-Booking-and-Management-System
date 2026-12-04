import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CircleCheck,
  Clock,
  Inbox,
  RefreshCw,
  Users,
} from 'lucide-react';
import { ColumnChart, StatusDonut } from '../../components/charts/Charts';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  PageHeader,
  SkeletonRows,
  StatCard,
  StatusBadge,
} from '../../components/common';
import { PatientCell } from '../../components/doctor/AppointmentActions';
import { useAppointmentWorkflow } from '../../components/doctor/AppointmentWorkflow';
import { byStartAscending, greeting, holdsSlot } from '../../components/doctor/appointmentHelpers';
import { appointmentApi, supportApi } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { formatDate, formatNumber, formatTime, formatTimeRange, timeAgo, todayInZone } from '../../utils/format';

/** Doctor home: today's list, pending requests and the weekly workload (SOAP: GetDoctorStatistics, GetAppointmentsByDoctor). */
export default function DoctorOverviewPage() {
  const { user } = useAuth();
  const today = todayInZone();
  const stats = useSoapQuery(() => supportApi.doctorStatistics(), []);
  const todayList = useSoapQuery(() => appointmentApi.byDoctor({ dateFrom: today, dateTo: today }), [today]);
  const pending = useSoapQuery(() => appointmentApi.byDoctor({ status: 'PENDING', dateFrom: today }), [today]);


  // Reload all three data sources together.
  // The empty dependency list is on purpose: the refetch functions are
  // only called when the user clicks, so we do not need to re-create this function.
  const refreshAll = useCallback(() => {
    stats.refetch();
    todayList.refetch();
    pending.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const workflow = useAppointmentWorkflow(refreshAll);

  const s = stats.data?.statistics;
  // Today's list: keep only appointments that still hold a time slot
  // (for example, not cancelled), then show the earliest first.
  const todays = (todayList.data?.appointments || []).filter(holdsSlot).sort(byStartAscending);

  // Pending requests: copy the array first so we do not change the original data,
  // then sort by start time.
  const requests = [...(pending.data?.appointments || [])].sort(byStartAscending);
  const lastName = (user?.fullName || '').replace(/^Dr\.?\s*/i, '').split(' ').slice(-1)[0];

  return (
    <>
      <PageHeader
        title={`${greeting()}, Dr. ${lastName}`}
        description={`${formatDate(today, 'full')} - you have ${todayList.loading ? '...' : todays.length} appointment${todays.length === 1 ? '' : 's'} today.`}
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} onClick={refreshAll}>
              Refresh
            </Button>
            <Button to="/doctor/schedule" icon={CalendarDays}>
              Open schedule
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Today's appointments" value={formatNumber(s?.todayAppointments)} icon={CalendarClock} tone="blue" loading={stats.loading} />
        <StatCard
          label="Pending requests"
          value={formatNumber(s?.pendingRequests)}
          icon={Inbox}
          tone="amber"
          loading={stats.loading}
          hint="Waiting for your decision"
        />
        <StatCard label="Upcoming confirmed" value={formatNumber(s?.upcomingAppointments)} icon={Clock} tone="teal" loading={stats.loading} />
        <StatCard
          label="Completed visits"
          value={formatNumber(s?.completedAppointments)}
          icon={CircleCheck}
          tone="green"
          loading={stats.loading}
          hint={s ? `${formatNumber(s.totalPatients)} patients in total` : undefined}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader
            title="Today's schedule"
            description={formatDate(today, 'full')}
            action={
              <Button to="/doctor/schedule" variant="ghost" size="sm" iconRight={ArrowRight}>
                Full schedule
              </Button>
            }
          />
          {todayList.loading ? (
            <SkeletonRows rows={4} />
          ) : todayList.error ? (
            <ErrorState error={todayList.error} onRetry={todayList.refetch} className="py-6" />
          ) : todays.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No appointments today" description="Enjoy a quieter day." className="py-8" />
          ) : (
            <ol className="relative space-y-3 border-l-2 border-primary-100 pl-5">
              {todays.map((appointment) => (
                <li key={appointment.appointmentId} className="relative">
                  <span className="absolute top-4 -left-[27px] h-3 w-3 rounded-full border-2 border-white bg-primary-600" aria-hidden="true" />
                  <div className="flex flex-col gap-3 rounded-xl border border-line p-3.5 sm:flex-row sm:items-center">
                    <div className="w-20 shrink-0">
                      <p className="font-display text-base font-bold text-ink">{formatTime(appointment.startTime)}</p>
                      <p className="text-xs text-muted">to {formatTime(appointment.endTime)}</p>
                    </div>
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => workflow.open(appointment)}>
                      <PatientCell appointment={appointment} detail={appointment.reason} />
                    </button>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={appointment.status} />
                      {workflow.actionsFor(appointment).slice(0, 2)}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader
            title="Appointment requests"
            description={requests.length ? `${requests.length} waiting for your decision` : 'Nothing waiting'}
            action={
              <Button to="/doctor/requests" variant="ghost" size="sm" iconRight={ArrowRight}>
                View all
              </Button>
            }
          />
          {pending.loading ? (
            <SkeletonRows rows={4} />
          ) : pending.error ? (
            <ErrorState error={pending.error} onRetry={pending.refetch} className="py-6" />
          ) : requests.length === 0 ? (
            <EmptyState icon={Inbox} title="No pending requests" description="New booking requests appear here." className="py-8" />
          ) : (
            <ul className="divide-y divide-line">
              {requests.slice(0, 5).map((appointment) => (
                <li key={appointment.appointmentId} className="py-3 first:pt-0">
                  <div className="flex items-start justify-between gap-3">
                    <button type="button" className="min-w-0 text-left" onClick={() => workflow.open(appointment)}>
                      <PatientCell
                        appointment={appointment}
                        detail={`${formatDate(appointment.appointmentDate, 'dayMonth')}, ${formatTimeRange(appointment.startTime, appointment.endTime)}`}
                      />
                    </button>
                    <span className="shrink-0 text-xs text-muted">{timeAgo(appointment.createdAt)}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 pl-12">{workflow.actionsFor(appointment)}</div>
                </li>
              ))}
            </ul>
          )}
          {requests.length > 5 ? (
            <p className="pt-3 text-xs text-muted">
              and {requests.length - 5} more -{' '}
              <Link to="/doctor/requests" className="font-semibold text-primary-600">
                review all requests
              </Link>
            </p>
          ) : null}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="This week" description="Appointments per day, Monday to Sunday" />
          {stats.loading ? (
            <SkeletonRows rows={3} />
          ) : stats.error ? (
            <ErrorState error={stats.error} onRetry={stats.refetch} className="py-6" />
          ) : (
            <ColumnChart data={s.weeklyAppointments} valueLabel="Appointments" height={240} caption="Appointments this week" />
          )}
        </Card>
        <Card>
          <CardHeader
            title="All appointments by status"
            description={s ? `${formatNumber(s.totalAppointments)} appointments in total` : undefined}
            action={
              <Button to="/doctor/patients" variant="ghost" size="sm" icon={Users}>
                My patients
              </Button>
            }
          />
          {stats.loading ? <SkeletonRows rows={3} /> : stats.error ? null : <StatusDonut data={s.statusBreakdown} />}
        </Card>
      </div>

      {workflow.dialogs}
    </>
  );
}
