/**
 * Small helpers shared by the doctor dashboard pages.
 * They mirror the server rules in backend/src/business/appointmentRules.js so
 * the pages only offer actions the service will accept.
 */
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { appointmentApi } from '../../services/api';
import { TIMEZONE } from '../../utils/format';

/** True once the start time has passed - "Complete" and "No-show" become valid. */
export const hasStarted = (appointment, at = new Date()) => new Date(appointment.startAtUtc) <= at;

/** True once the end time has passed - a request can then no longer be confirmed. */
export const hasEnded = (appointment, at = new Date()) => new Date(appointment.endAtUtc) <= at;

/** Statuses that occupy a slot in the schedule (cancelled / rejected ones free it). */
export const HOLDS_SLOT = ['PENDING', 'CONFIRMED', 'COMPLETED', 'NO_SHOW'];
export const holdsSlot = (appointment) => HOLDS_SLOT.includes(appointment.status);

export const CLOSED_STATUSES = ['REJECTED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'];

const startKey = (appointment) => `${appointment.appointmentDate} ${appointment.startTime}`;
export const byStartAscending = (a, b) => startKey(a).localeCompare(startKey(b));
export const byStartDescending = (a, b) => startKey(b).localeCompare(startKey(a));

/** "Good morning" / "Good afternoon" / "Good evening" in the hospital timezone. */
export function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: TIMEZONE, hour: 'numeric', hourCycle: 'h23' }).format(new Date()),
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * State for a dialog that shows one record. The record is kept while the
 * dialog closes, so its content does not vanish during the exit animation.
 *
 *   const details = useDialog();
 *   details.show(appointment);  <Modal open={details.open} onClose={details.close}>{details.item...}</Modal>
 */
export function useDialog() {
  const [state, setState] = useState({ item: null, open: false });
  const show = useCallback((item) => setState({ item, open: true }), []);
  const close = useCallback(() => setState((current) => ({ ...current, open: false })), []);
  return { item: state.item, open: state.open, show, close };
}

/**
 * One-click "Confirm" for a pending request (SOAP: ConfirmAppointment).
 * `confirmingId` is the appointment currently being confirmed (for the button spinner).
 */
export function useConfirmAppointment(onDone) {
  const [confirmingId, setConfirmingId] = useState(null);
  const confirm = useCallback(
    async (appointment) => {
      setConfirmingId(appointment.appointmentId);
      try {
        const response = await appointmentApi.confirm(appointment.appointmentId);
        toast.success('Appointment confirmed', {
          description: `${appointment.patientName || 'The patient'} has been notified.`,
        });
        onDone?.(response.appointment);
      } catch (fault) {
        toast.error(fault.message);
      } finally {
        setConfirmingId(null);
      }
    },
    [onDone],
  );
  return { confirmingId, confirm };
}
