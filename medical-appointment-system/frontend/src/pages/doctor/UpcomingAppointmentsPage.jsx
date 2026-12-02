import { useMemo } from 'react';
import { CalendarClock, ClipboardCheck, Eye, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, CardHeader, EmptyState, ErrorState, PageHeader, SkeletonRows, StatusBadge } from '../../components/common';
import { PatientCell } from '../../components/doctor/AppointmentActions';
import { useAppointmentWorkflow } from '../../components/doctor/AppointmentWorkflow';
import { byStartAscending, hasStarted } from '../../components/doctor/appointmentHelpers';
import { appointmentApi } from '../../services/api';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { formatDate, formatTime, formatTimeRange, relativeDay } from '../../utils/format';

function AppointmentRow({ appointment, workflow, showDate = false }) {
  return (
    <li className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center">
      <div className="w-24 shrink-0">
        <p className="font-display text-sm font-bold text-ink">{formatTime(appointment.startTime)}</p>
        <p className="text-xs text-muted">{showDate ? formatDate(appointment.appointmentDate, 'dayMonth') : `to ${formatTime(appointment.endTime)}`}</p>
      </div>
      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => workflow.open(appointment)}>
        <PatientCell appointment={appointment} detail={appointment.reason || appointment.patientPhone} />
      </button>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={appointment.status} />
        <Button size="sm" variant="ghost" icon={Eye} onClick={() => workflow.open(appointment)}>
          Details
        </Button>
        {workflow.actionsFor(appointment)}
      </div>
    </li>
  );
}

/**
 * Confirmed appointments: those whose time has come and need an outcome
 * (complete / no-show), then the upcoming ones grouped by day.
 */
export default function UpcomingAppointmentsPage() {
  const confirmed = useSoapQuery(() => appointmentApi.byDoctor({ status: 'CONFIRMED' }), []);
  const workflow = useAppointmentWorkflow(() => confirmed.refetch());

  const { awaiting, groups, total } = useMemo(() => {
    const all = [...(confirmed.data?.appointments || [])].sort(byStartAscending);
    const future = all.filter((item) => !hasStarted(item));
    const byDay = new Map();
    future.forEach((item) => {
      if (!byDay.has(item.appointmentDate)) byDay.set(item.appointmentDate, []);
      byDay.get(item.appointmentDate).push(item);
    });
    return { awaiting: all.filter(hasStarted), groups: [...byDay.entries()], total: future.length };
  }, [confirmed.data]);

  return (
    <>
      <PageHeader
        title="Upcoming appointments"
        description="Your confirmed visits. Record the outcome once an appointment has started."
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={() => confirmed.refetch({ silent: false })}>
            Refresh
          </Button>
        }
      />

      {confirmed.loading ? (
        <Card>
          <SkeletonRows rows={6} />
        </Card>
      ) : confirmed.error ? (
        <Card>
          <ErrorState error={confirmed.error} onRetry={confirmed.refetch} title="Your appointments could not be loaded" />
        </Card>
      ) : (
        <div className="space-y-6">
          {awaiting.length > 0 ? (
            <Card className="border-amber-200">
              <CardHeader
                title="Awaiting outcome"
                description="These appointments have started. Mark each one as completed or as a no-show."
                action={<Badge tone="amber" dot>{awaiting.length} to record</Badge>}
              />
              <ul className="divide-y divide-line">
                {awaiting.map((appointment) => (
                  <AppointmentRow key={appointment.appointmentId} appointment={appointment} workflow={workflow} showDate />
                ))}
              </ul>
            </Card>
          ) : null}

          {total === 0 ? (
            <Card>
              <EmptyState
                icon={awaiting.length ? ClipboardCheck : CalendarClock}
                title="No upcoming confirmed appointments"
                description="Confirm pending requests to see them here."
                action={<Button to="/doctor/requests" variant="outline">Review requests</Button>}
              />
            </Card>
          ) : (
            groups.map(([date, items]) => (
              <Card key={date}>
                <CardHeader
                  title={relativeDay(date)}
                  description={`${formatDate(date, 'full')} - ${items.length} appointment${items.length === 1 ? '' : 's'}, ${formatTimeRange(items[0].startTime, items[items.length - 1].endTime)}`}
                />
                <ul className="divide-y divide-line">
                  {items.map((appointment) => (
                    <AppointmentRow key={appointment.appointmentId} appointment={appointment} workflow={workflow} />
                  ))}
                </ul>
              </Card>
            ))
          )}
        </div>
      )}

      {workflow.dialogs}
    </>
  );
}
