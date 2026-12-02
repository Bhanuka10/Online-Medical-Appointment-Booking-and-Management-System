import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarDays, CalendarOff, ChevronLeft, ChevronRight, Clock, Eye } from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  SkeletonRows,
  StatusBadge,
} from '../../components/common';
import { PatientCell } from '../../components/doctor/AppointmentActions';
import { useAppointmentWorkflow } from '../../components/doctor/AppointmentWorkflow';
import { byStartAscending } from '../../components/doctor/appointmentHelpers';
import { appointmentApi, doctorApi } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { APPOINTMENT_STATUS, DAYS_OF_WEEK, STATUS_CHART_COLORS } from '../../utils/constants';
import { addDays, cn, dayCodeOf, formatDate, formatTime, todayInZone } from '../../utils/format';

const pad = (value) => String(value).padStart(2, '0');

function monthInfo(month) {
  const [year, monthIndex] = month.split('-').map(Number);
  const days = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  const first = `${month}-01`;
  const last = `${month}-${pad(days)}`;
  const leading = DAYS_OF_WEEK.findIndex((day) => day.value === dayCodeOf(first));
  const label = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, monthIndex - 1, 1)),
  );
  return { first, last, days, leading, label };
}

function shiftMonth(month, delta) {
  const [year, monthIndex] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, monthIndex - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
}

/** Month calendar of the doctor's appointments with a day agenda (SOAP: GetAppointmentsByDoctor, GetDoctorAvailability). */
export default function DoctorSchedulePage() {
  const { user } = useAuth();
  const today = todayInZone();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const info = monthInfo(month);

  const appointments = useSoapQuery(
    () => appointmentApi.byDoctor({ dateFrom: info.first, dateTo: info.last }),
    [info.first, info.last],
  );
  const availability = useSoapQuery(() => doctorApi.availability(user.doctorId), [user.doctorId]);
  const workflow = useAppointmentWorkflow(() => appointments.refetch());

  const schedule = availability.data?.availability;
  const blocked = useMemo(() => new Map((schedule?.blockedDates || []).map((item) => [item.date, item.reason])), [schedule]);
  const byDate = useMemo(() => {
    const map = new Map();
    (appointments.data?.appointments || []).forEach((item) => {
      if (!map.has(item.appointmentDate)) map.set(item.appointmentDate, []);
      map.get(item.appointmentDate).push(item);
    });
    map.forEach((list) => list.sort(byStartAscending));
    return map;
  }, [appointments.data]);

  const isWorking = (date) => !schedule || (schedule.workingDays.includes(dayCodeOf(date)) && !blocked.has(date));
  const dayList = byDate.get(selected) || [];
  const active = dayList.filter((item) => !['CANCELLED', 'REJECTED'].includes(item.status));
  const closed = dayList.filter((item) => ['CANCELLED', 'REJECTED'].includes(item.status));

  const goTo = (delta) => {
    const next = shiftMonth(month, delta);
    setMonth(next);
    setSelected(next === today.slice(0, 7) ? today : `${next}-01`);
  };
  const goToday = () => {
    setMonth(today.slice(0, 7));
    setSelected(today);
  };

  const cells = [
    ...Array.from({ length: info.leading }, () => null),
    ...Array.from({ length: info.days }, (_, index) => addDays(info.first, index)),
  ];

  return (
    <>
      <PageHeader
        title="My schedule"
        description={
          schedule
            ? `Working hours ${formatTime(schedule.startTime)} - ${formatTime(schedule.endTime)}, ${schedule.appointmentDuration}-minute appointments.`
            : 'Your appointments by day.'
        }
        actions={
          <Button to="/doctor/availability" variant="outline" icon={Clock}>
            Manage availability
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{info.label}</h2>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" onClick={goToday}>
                Today
              </Button>
              <Button variant="ghost" size="icon" onClick={() => goTo(-1)} aria-label="Previous month">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => goTo(1)} aria-label="Next month">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {appointments.error ? (
            <ErrorState error={appointments.error} onRetry={appointments.refetch} title="The schedule could not be loaded" />
          ) : (
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="grid" aria-label={info.label}>
              {DAYS_OF_WEEK.map((day) => (
                <div key={day.value} className="pb-1 text-center text-xs font-semibold tracking-wide text-muted uppercase" role="columnheader">
                  {day.short}
                </div>
              ))}
              {cells.map((date, index) => {
                if (!date) return <div key={`blank-${index}`} aria-hidden="true" />;
                const items = (byDate.get(date) || []).filter((item) => !['CANCELLED', 'REJECTED'].includes(item.status));
                const isSelected = date === selected;
                const working = isWorking(date);
                return (
                  <button
                    key={date}
                    type="button"
                    role="gridcell"
                    aria-selected={isSelected}
                    onClick={() => setSelected(date)}
                    title={blocked.has(date) ? `Blocked${blocked.get(date) ? `: ${blocked.get(date)}` : ''}` : undefined}
                    className={cn(
                      'flex min-h-16 flex-col items-start rounded-lg border p-1.5 text-left transition-colors sm:min-h-20 sm:p-2',
                      isSelected
                        ? 'border-primary-600 bg-primary-50 ring-2 ring-primary-600/20'
                        : working
                          ? 'border-line bg-white hover:border-primary-300'
                          : 'border-line bg-slate-50 text-slate-400 hover:border-slate-300',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
                        date === today ? 'bg-primary-600 text-white' : '',
                      )}
                    >
                      {Number(date.slice(8))}
                    </span>
                    {appointments.loading ? (
                      <Skeleton className="mt-auto h-3 w-8" />
                    ) : items.length > 0 ? (
                      <span className="mt-auto flex w-full flex-col gap-0.5">
                        <span className="flex flex-wrap gap-0.5" aria-hidden="true">
                          {items.slice(0, 6).map((item) => (
                            <span key={item.appointmentId} className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_CHART_COLORS[item.status] }} />
                          ))}
                        </span>
                        <span className="text-xs font-semibold text-ink">
                          {items.length}
                          <span className="hidden font-normal text-muted sm:inline"> appt{items.length === 1 ? '' : 's'}</span>
                        </span>
                      </span>
                    ) : blocked.has(date) ? (
                      <CalendarOff className="mt-auto h-3.5 w-3.5 text-slate-400" aria-label="Blocked" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
            {['PENDING', 'CONFIRMED', 'COMPLETED', 'NO_SHOW'].map((status) => (
              <span key={status} className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: STATUS_CHART_COLORS[status] }} aria-hidden="true" />
                {APPOINTMENT_STATUS[status].label}
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border border-line bg-slate-50" aria-hidden="true" /> Day off / blocked
            </span>
          </div>
        </Card>

        <Card>
          <CardHeader
            title={formatDate(selected, 'full')}
            description={
              blocked.has(selected)
                ? `Blocked${blocked.get(selected) ? ` - ${blocked.get(selected)}` : ''}`
                : isWorking(selected)
                  ? `${active.length} appointment${active.length === 1 ? '' : 's'}`
                  : 'Not a working day'
            }
          />
          {appointments.loading ? (
            <SkeletonRows rows={4} />
          ) : active.length === 0 && closed.length === 0 ? (
            <EmptyState icon={CalendarDays} title="Nothing scheduled" description="Select another day in the calendar." className="py-8" />
          ) : (
            <motion.ul key={selected} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
              {[...active, ...closed].map((appointment) => (
                <li
                  key={appointment.appointmentId}
                  className={cn(
                    'rounded-xl border border-line p-3.5',
                    ['CANCELLED', 'REJECTED'].includes(appointment.status) && 'bg-slate-50 opacity-75',
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {formatTime(appointment.startTime)} - {formatTime(appointment.endTime)}
                      </p>
                      <div className="mt-2">
                        <PatientCell appointment={appointment} />
                      </div>
                    </div>
                    <StatusBadge status={appointment.status} />
                  </div>
                  {appointment.reason ? <p className="mt-2 line-clamp-2 text-sm text-slate-600">{appointment.reason}</p> : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant="ghost" icon={Eye} onClick={() => workflow.open(appointment)}>
                      Details
                    </Button>
                    {workflow.actionsFor(appointment)}
                  </div>
                </li>
              ))}
            </motion.ul>
          )}
        </Card>
      </div>

      {workflow.dialogs}
    </>
  );
}
