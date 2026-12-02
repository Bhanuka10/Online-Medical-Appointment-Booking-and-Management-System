/**
 * Weekly schedule and blocked-date editor for one doctor.
 *
 *   <AvailabilityEditor doctorId="DOC001" />
 *
 * Used by the doctor ("Manage availability") and by administrators (from
 * "Manage doctors"). SOAP: GetDoctorAvailability, SetDoctorAvailability,
 * BlockDoctorDate, RemoveBlockedDate. The server validates the schedule again
 * (backend/src/business/slots.js) - the checks here only give early feedback.
 */
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarOff, Coffee, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, CardHeader, ConfirmDialog, EmptyState, ErrorState, Input, Select, Skeleton } from '../common';
import { availabilityApi, doctorApi } from '../../services/api';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { DAYS_OF_WEEK } from '../../utils/constants';
import { addDays, cn, formatDate, formatTime, todayInZone } from '../../utils/format';

const DURATIONS = [10, 15, 20, 30, 45, 60, 90].map((value) => ({ value: String(value), label: `${value} minutes` }));
const DEFAULT_SCHEDULE = { workingDays: ['MON', 'TUE', 'WED', 'THU', 'FRI'], startTime: '09:00', endTime: '17:00', appointmentDuration: 30, breaks: [] };

const toMinutes = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};
const toTime = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Same algorithm as the server: slots back to back, skipping breaks. */
function previewSlots({ startTime, endTime, appointmentDuration, breaks }) {
  if (!startTime || !endTime || !appointmentDuration) return [];
  const end = toMinutes(endTime);
  const ranges = breaks.filter((item) => item.startTime && item.endTime).map((item) => [toMinutes(item.startTime), toMinutes(item.endTime)]);
  const slots = [];
  let cursor = toMinutes(startTime);
  while (cursor + appointmentDuration <= end && slots.length < 200) {
    const slotEnd = cursor + appointmentDuration;
    const blocking = ranges.find(([from, to]) => cursor < to && from < slotEnd);
    if (blocking) {
      cursor = Math.max(blocking[1], cursor + 1);
      continue;
    }
    slots.push(toTime(cursor));
    cursor = slotEnd;
  }
  return slots;
}

function validate(form) {
  const problems = {};
  if (form.workingDays.length === 0) problems.workingDays = 'Select at least one working day';
  if (!form.startTime || !form.endTime || toMinutes(form.startTime) >= toMinutes(form.endTime)) {
    problems.endTime = 'End time must be later than start time';
  }
  const sorted = [...form.breaks].sort((a, b) => a.startTime.localeCompare(b.startTime));
  sorted.forEach((item, index) => {
    if (!item.startTime || !item.endTime || item.startTime >= item.endTime) {
      problems.breaks = 'Each break needs an end time later than its start time';
    } else if (item.startTime < form.startTime || item.endTime > form.endTime) {
      problems.breaks = `Break ${item.startTime}-${item.endTime} must be inside the working hours`;
    } else if (index > 0 && sorted[index - 1].endTime > item.startTime) {
      problems.breaks = 'Breaks must not overlap';
    }
  });
  if (Object.keys(problems).length === 0 && previewSlots(form).length === 0) {
    problems.appointmentDuration = 'These hours and breaks leave no room for an appointment';
  }
  return problems;
}

function WeeklyScheduleCard({ doctorId, availability, onSaved }) {
  const initial = useMemo(
    () =>
      availability
        ? {
            workingDays: availability.workingDays,
            startTime: availability.startTime,
            endTime: availability.endTime,
            appointmentDuration: availability.appointmentDuration,
            breaks: (availability.breaks || []).map((item) => ({ ...item, label: item.label || '' })),
          }
        : DEFAULT_SCHEDULE,
    [availability],
  );
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  useEffect(() => setForm(initial), [initial]);

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const slots = previewSlots(form);
  const set = (patch) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors({});
  };
  const toggleDay = (day) =>
    set({ workingDays: form.workingDays.includes(day) ? form.workingDays.filter((item) => item !== day) : [...form.workingDays, day] });
  const setBreak = (index, patch) => set({ breaks: form.breaks.map((item, position) => (position === index ? { ...item, ...patch } : item)) });

  const save = async () => {
    const problems = validate(form);
    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      return;
    }
    setSaving(true);
    try {
      const order = DAYS_OF_WEEK.map((day) => day.value);
      const response = await availabilityApi.set({
        doctorId,
        workingDays: [...form.workingDays].sort((a, b) => order.indexOf(a) - order.indexOf(b)),
        startTime: form.startTime,
        endTime: form.endTime,
        appointmentDuration: Number(form.appointmentDuration),
        breaks: form.breaks.map((item) => ({ startTime: item.startTime, endTime: item.endTime, label: item.label.trim() || undefined })),
      });
      toast.success('Availability saved', { description: 'Patients now see the new time slots.' });
      onSaved(response.availability);
    } catch (fault) {
      const fieldProblems = {};
      (fault.fieldErrors || []).forEach(({ field, message }) => {
        fieldProblems[field.split('.')[0].replace(/\[\d+\]$/, '')] = message;
      });
      setErrors(fieldProblems);
      toast.error(fault.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Weekly schedule"
        description="Existing appointments are kept when you change the schedule."
        action={
          dirty ? (
            <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => setForm(initial)}>
              Reset
            </Button>
          ) : null
        }
      />

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">Working days</legend>
        <div className="flex flex-wrap gap-2">
          {DAYS_OF_WEEK.map((day) => {
            const active = form.workingDays.includes(day.value);
            return (
              <button
                key={day.value}
                type="button"
                aria-pressed={active}
                onClick={() => toggleDay(day.value)}
                className={cn(
                  'h-10 min-w-14 rounded-lg border px-3 text-sm font-semibold transition-colors',
                  active ? 'border-primary-600 bg-primary-600 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-primary-300',
                )}
              >
                {day.short}
              </button>
            );
          })}
        </div>
        {errors.workingDays ? <p className="mt-1.5 text-xs font-medium text-red-600">{errors.workingDays}</p> : null}
      </fieldset>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <Input label="Start time" type="time" step={300} value={form.startTime} onChange={(event) => set({ startTime: event.target.value })} error={errors.startTime} />
        <Input label="End time" type="time" step={300} value={form.endTime} onChange={(event) => set({ endTime: event.target.value })} error={errors.endTime} />
        <Select
          label="Appointment duration"
          options={DURATIONS}
          value={String(form.appointmentDuration)}
          onChange={(event) => set({ appointmentDuration: Number(event.target.value) })}
          error={errors.appointmentDuration}
        />
      </div>

      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-slate-700">Breaks</p>
          <Button
            size="sm"
            variant="subtle"
            icon={Plus}
            disabled={form.breaks.length >= 6}
            onClick={() => set({ breaks: [...form.breaks, { startTime: '12:00', endTime: '13:00', label: 'Lunch' }] })}
          >
            Add break
          </Button>
        </div>
        {form.breaks.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-muted">No breaks - appointments run back to back.</p>
        ) : (
          <ul className="space-y-2">
            <AnimatePresence initial={false}>
              {form.breaks.map((item, index) => (
                <motion.li
                  // eslint-disable-next-line react/no-array-index-key
                  key={index}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="grid grid-cols-[auto_1fr_1fr_auto] items-center gap-2 sm:grid-cols-[auto_1fr_1fr_2fr_auto]"
                >
                  <Coffee className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <Input type="time" step={300} aria-label="Break start" value={item.startTime} onChange={(event) => setBreak(index, { startTime: event.target.value })} />
                  <Input type="time" step={300} aria-label="Break end" value={item.endTime} onChange={(event) => setBreak(index, { endTime: event.target.value })} />
                  <Input
                    aria-label="Break label"
                    placeholder="Label (optional)"
                    maxLength={60}
                    value={item.label}
                    onChange={(event) => setBreak(index, { label: event.target.value })}
                    wrapperClassName="col-span-3 col-start-2 sm:col-span-1 sm:col-start-auto"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove break"
                    className="row-start-1 col-start-4 sm:col-start-5"
                    onClick={() => set({ breaks: form.breaks.filter((_, position) => position !== index) })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
        {errors.breaks ? <p className="mt-1.5 text-xs font-medium text-red-600">{errors.breaks}</p> : null}
      </div>

      <div className="mt-6 rounded-xl bg-slate-50 p-4">
        <p className="text-sm font-semibold text-ink">
          Preview: {slots.length} slot{slots.length === 1 ? '' : 's'} per working day
        </p>
        <div className="mt-3 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
          {slots.map((time) => (
            <span key={time} className="rounded-md border border-line bg-white px-2 py-1 text-xs font-medium text-slate-700">
              {formatTime(time)}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <Button icon={Save} onClick={save} loading={saving} disabled={!dirty && Boolean(availability)}>
          {availability ? 'Save schedule' : 'Publish schedule'}
        </Button>
      </div>
    </Card>
  );
}

function BlockedDatesCard({ doctorId, availability, onSaved }) {
  const today = todayInZone();
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(null);

  const upcoming = (availability?.blockedDates || []).filter((item) => item.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const past = (availability?.blockedDates || []).length - upcoming.length;

  const block = async () => {
    if (!date) {
      setError('Choose a date');
      return;
    }
    setBusy(true);
    try {
      const response = await availabilityApi.blockDate({ doctorId, date, reason: reason.trim() });
      toast.success(response.message);
      onSaved(response.availability);
      setDate('');
      setReason('');
    } catch (fault) {
      setError(fault.message);
    } finally {
      setBusy(false);
    }
  };

  const unblock = async () => {
    try {
      const response = await availabilityApi.unblockDate({ doctorId, date: removing.date });
      toast.success(response.message);
      onSaved(response.availability);
    } catch (fault) {
      toast.error(fault.message);
    } finally {
      setRemoving(null);
    }
  };

  return (
    <Card>
      <CardHeader title="Blocked dates" description="Days off, conferences or leave. A date with open appointments cannot be blocked." />
      {!availability ? (
        <p className="text-sm text-muted">Publish a weekly schedule first.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
            <Input
              type="date"
              aria-label="Date to block"
              min={today}
              max={addDays(today, 365)}
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
                setError('');
              }}
              error={error}
            />
            <Input placeholder="Reason (optional)" aria-label="Reason" maxLength={120} value={reason} onChange={(event) => setReason(event.target.value)} />
            <Button icon={CalendarOff} onClick={block} loading={busy} className="sm:col-span-2 sm:justify-self-start">
              Block date
            </Button>
          </div>

          {upcoming.length === 0 ? (
            <EmptyState icon={CalendarOff} title="No blocked dates" description="All your working days are bookable." className="py-8" />
          ) : (
            <ul className="mt-5 divide-y divide-line">
              {upcoming.map((item) => (
                <li key={item.date} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">{formatDate(item.date, 'full')}</p>
                    <p className="text-xs text-muted">{item.reason || 'No reason given'}</p>
                  </div>
                  <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setRemoving(item)}>
                    Unblock
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {past > 0 ? <p className="mt-3 text-xs text-muted">{past} past blocked date{past === 1 ? '' : 's'} not shown.</p> : null}
        </>
      )}

      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        onConfirm={unblock}
        title="Make this date bookable again?"
        message={removing ? `${formatDate(removing.date, 'full')} will be open for bookings.` : ''}
        confirmLabel="Unblock date"
        cancelLabel="Keep blocked"
        tone="primary"
      />
    </Card>
  );
}

export function AvailabilityEditor({ doctorId }) {
  const query = useSoapQuery(() => doctorApi.availability(doctorId), [doctorId], { enabled: Boolean(doctorId) });
  // A doctor without a schedule yet is reported as NOT_FOUND: start from the defaults.
  const missing = query.error?.code === 'NOT_FOUND';
  const availability = query.data?.availability || null;
  const onSaved = (next) => query.setData({ availability: next });

  if (query.loading) {
    return (
      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Skeleton className="h-[30rem] rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }
  if (query.error && !missing) {
    return (
      <Card>
        <ErrorState error={query.error} onRetry={query.refetch} title="The schedule could not be loaded" />
      </Card>
    );
  }
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <WeeklyScheduleCard doctorId={doctorId} availability={availability} onSaved={onSaved} />
      <BlockedDatesCard doctorId={doctorId} availability={availability} onSaved={onSaved} />
    </div>
  );
}
