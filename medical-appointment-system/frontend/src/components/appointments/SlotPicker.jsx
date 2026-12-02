import { useEffect, useMemo, useRef } from 'react';
import { CalendarX2, Moon, Sun, Sunrise } from 'lucide-react';
import { EmptyState, ErrorState, Skeleton } from '../common';
import { availabilityApi } from '../../services/api';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { addDays, cn, dayCodeOf, formatDate, formatTime, todayInZone } from '../../utils/format';

const PERIODS = [
  { key: 'morning', label: 'Morning', icon: Sunrise, test: (hour) => hour < 12 },
  { key: 'afternoon', label: 'Afternoon', icon: Sun, test: (hour) => hour >= 12 && hour < 17 },
  { key: 'evening', label: 'Evening', icon: Moon, test: (hour) => hour >= 17 },
];

/**
 * Date and time-slot chooser for one doctor (SOAP: GetAvailableSlots).
 *
 *   <SlotPicker doctorId={id} workingDays={doctor.workingDays} blockedDates={availability.blockedDates}
 *     date={date} time={time} onChange={({ date, time }) => ...} maxDays={60} refreshKey={n} />
 *
 * - The strip shows the next 14 days; days the doctor does not work are dimmed.
 *   The date field next to it reaches any date inside the booking window.
 * - Booked and past slots are shown but disabled, so people see why a time is unavailable.
 * - Change `refreshKey` to reload the slots (for example after a failed booking).
 */
export function SlotPicker({ doctorId, workingDays = [], blockedDates = [], date, time, onChange, maxDays = 60, refreshKey = 0 }) {
  const today = todayInZone();
  const lastDate = addDays(today, maxDays);
  const blocked = useMemo(() => new Set(blockedDates.map((item) => item.date)), [blockedDates]);
  const isWorkingDay = (value) => workingDays.length === 0 || (workingDays.includes(dayCodeOf(value)) && !blocked.has(value));
  const strip = useMemo(() => Array.from({ length: 14 }, (_, index) => addDays(today, index)), [today]);

  // Start on the first day the doctor works.
  const initialised = useRef(false);
  useEffect(() => {
    if (initialised.current || date) return;
    initialised.current = true;
    onChange({ date: strip.find(isWorkingDay) || today, time: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  const slots = useSoapQuery(() => availabilityApi.slots(doctorId, date), [doctorId, date, refreshKey], {
    enabled: Boolean(doctorId && date),
  });
  const day = slots.data;

  // If the chosen time is no longer free after a reload, clear it.
  useEffect(() => {
    if (!time || !day) return;
    const chosen = day.slots.find((slot) => slot.startTime === time);
    if (!chosen || !chosen.available) onChange({ date, time: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);

  const grouped = PERIODS.map((period) => ({
    ...period,
    slots: (day?.slots || []).filter((slot) => period.test(Number(slot.startTime.slice(0, 2)))),
  })).filter((period) => period.slots.length > 0);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-700">1. Choose a date</h3>
        <label className="flex items-center gap-2 text-xs text-muted">
          <span className="hidden sm:inline">Other date</span>
          <input
            type="date"
            value={date || ''}
            min={today}
            max={lastDate}
            onChange={(event) => event.target.value && onChange({ date: event.target.value, time: '' })}
            className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs text-ink focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-100"
            aria-label="Choose another date"
          />
        </label>
      </div>

      <div className="scroll-slim -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-2" role="listbox" aria-label="Dates">
        {strip.map((value) => {
          const selected = value === date;
          const working = isWorkingDay(value);
          return (
            <button
              key={value}
              type="button"
              role="option"
              aria-selected={selected}
              onClick={() => onChange({ date: value, time: '' })}
              className={cn(
                'flex w-16 shrink-0 flex-col items-center rounded-xl border px-2 py-2.5 transition-colors',
                selected
                  ? 'border-primary-600 bg-primary-600 text-white shadow-sm'
                  : working
                    ? 'border-line bg-white text-ink hover:border-primary-300 hover:bg-primary-50'
                    : 'border-line bg-slate-50 text-slate-400 hover:border-slate-300',
              )}
              title={working ? formatDate(value, 'full') : `${formatDate(value, 'full')} - not a working day`}
            >
              <span className="text-xs font-medium uppercase">{value === today ? 'Today' : formatDate(value, 'weekday').slice(0, 3)}</span>
              <span className="font-display text-xl leading-tight font-bold">{Number(value.slice(8))}</span>
              <span className="text-xs">{formatDate(value, 'dayMonth').split(' ')[1]}</span>
            </button>
          );
        })}
      </div>

      <h3 className="mt-5 text-sm font-semibold text-slate-700">
        2. Choose a time
        {date ? <span className="ml-2 font-normal text-muted">{formatDate(date, 'full')}</span> : null}
      </h3>

      <div className="mt-3 min-h-28" aria-live="polite">
        {/* `day` is also missing for the one render between choosing a date and the query starting. */}
        {!date || slots.loading || (!day && !slots.error) ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="status" aria-label="Loading time slots">
            {Array.from({ length: 8 }, (_, index) => (
              <Skeleton key={index} className="h-10 rounded-lg" />
            ))}
          </div>
        ) : slots.error ? (
          <ErrorState error={slots.error} onRetry={slots.refetch} title="The time slots could not be loaded" className="py-6" />
        ) : !day.working || day.slots.length === 0 ? (
          <EmptyState icon={CalendarX2} title="No appointments on this date" description={day.note || 'Please choose another date.'} className="py-6" />
        ) : (
          <div className="space-y-4">
            {grouped.map(({ key, label, icon: Icon, slots: periodSlots }) => (
              <div key={key}>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {periodSlots.map((slot) => {
                    const selected = slot.startTime === time;
                    return (
                      <button
                        key={slot.startTime}
                        type="button"
                        disabled={!slot.available}
                        aria-pressed={selected}
                        onClick={() => onChange({ date, time: slot.startTime })}
                        title={slot.status === 'BOOKED' ? 'Already booked' : slot.status === 'PAST' ? 'No longer bookable' : undefined}
                        className={cn(
                          'h-10 rounded-lg border text-sm font-medium transition-colors',
                          selected
                            ? 'border-primary-600 bg-primary-600 text-white shadow-sm'
                            : slot.available
                              ? 'border-slate-300 bg-white text-ink hover:border-primary-400 hover:bg-primary-50'
                              : 'cursor-not-allowed border-line bg-slate-50 text-slate-400 line-through',
                        )}
                      >
                        {formatTime(slot.startTime)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <p className="text-xs text-muted">
              {day.availableCount} of {day.slots.length} slots available - each appointment lasts {day.appointmentDuration} minutes.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
