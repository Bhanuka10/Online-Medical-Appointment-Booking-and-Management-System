import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CalendarCheck, CircleCheck, Info, LogIn } from 'lucide-react';
import { toast } from 'sonner';
import { SlotPicker } from './SlotPicker';
import { Button, StatusBadge, Textarea } from '../common';
import { appointmentApi } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useBookingLink } from '../../hooks/useBookingLink';
import { usePlatformSettings } from '../../hooks/usePlatformSettings';
import { formatDate, formatTimeRange } from '../../utils/format';

/** Faults after which the slot list is stale and has to be reloaded. */
const SLOT_FAULTS = ['SLOT_UNAVAILABLE', 'INVALID_SLOT', 'PATIENT_DOUBLE_BOOKING'];

/**
 * Complete booking flow for one doctor: date -> time -> reason -> confirm
 * (SOAP: GetAvailableSlots, BookAppointment).
 *
 *   <BookingPanel doctor={doctor} availability={availability} initialDate="2026-12-10" initialTime="10:30" />
 *
 * Visitors who are not signed in as a patient can browse the slots; the
 * button then takes them to sign in and brings them back with their choice.
 */
export function BookingPanel({ doctor, availability, initialDate = '', initialTime = '', onBooked }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const settings = usePlatformSettings();
  const bookingLink = useBookingLink();
  const [selection, setSelection] = useState({ date: initialDate, time: initialTime });
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [booked, setBooked] = useState(null);

  const isPatient = user?.role === 'patient';
  const isStaff = user && !isPatient;

  const submit = async () => {
    if (!isPatient) {
      const link = bookingLink(doctor.doctorId, selection);
      navigate(link.to, { state: link.state });
      return;
    }
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setReasonError('Briefly describe the reason for your visit (at least 3 characters).');
      return;
    }
    setSubmitting(true);
    try {
      const response = await appointmentApi.book({
        doctorId: doctor.doctorId,
        appointmentDate: selection.date,
        appointmentTime: selection.time,
        reason: trimmed,
      });
      setBooked(response.appointment);
      toast.success('Appointment request sent', { description: `${doctor.fullName} will confirm it shortly.` });
      onBooked?.(response.appointment);
    } catch (error) {
      toast.error(error.message);
      if (SLOT_FAULTS.includes(error.code)) {
        setSelection((current) => ({ ...current, time: '' }));
        setRefreshKey((value) => value + 1);
      }
      const reasonIssue = error.fieldErrors?.find((item) => item.field === 'reason');
      if (reasonIssue) setReasonError(reasonIssue.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (booked) {
    return (
      <motion.div className="text-center" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CircleCheck className="h-9 w-9" aria-hidden="true" />
        </span>
        <h3 className="mt-4 text-xl font-bold">Appointment request sent</h3>
        <p className="mt-1 text-sm text-muted">
          You will be notified as soon as {doctor.fullName} confirms your appointment.
        </p>
        <dl className="mx-auto mt-6 max-w-sm space-y-3 rounded-xl border border-line bg-slate-50 p-4 text-left text-sm">
          <div className="flex justify-between gap-4"><dt className="text-muted">Reference</dt><dd className="font-mono font-semibold">{booked.appointmentId}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted">Doctor</dt><dd className="font-medium">{doctor.fullName}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted">Date</dt><dd className="font-medium">{formatDate(booked.appointmentDate)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-muted">Time</dt><dd className="font-medium">{formatTimeRange(booked.startTime, booked.endTime)}</dd></div>
          <div className="flex items-center justify-between gap-4"><dt className="text-muted">Status</dt><dd><StatusBadge status={booked.status} /></dd></div>
        </dl>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Button to="/patient/appointments" icon={CalendarCheck}>View my appointments</Button>
          <Button
            variant="outline"
            onClick={() => {
              setBooked(null);
              setReason('');
              setSelection({ date: selection.date, time: '' });
              setRefreshKey((value) => value + 1);
            }}
          >
            Book another
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <div>
      <SlotPicker
        doctorId={doctor.doctorId}
        workingDays={availability?.workingDays || doctor.workingDays}
        blockedDates={availability?.blockedDates}
        date={selection.date}
        time={selection.time}
        onChange={setSelection}
        maxDays={settings.maxAdvanceBookingDays}
        refreshKey={refreshKey}
      />

      {isPatient ? (
        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold text-slate-700">3. Reason for your visit</h3>
          <Textarea
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              if (reasonError) setReasonError('');
            }}
            rows={3}
            maxLength={500}
            placeholder="For example: follow-up on blood pressure, persistent cough for a week..."
            error={reasonError}
            hint="Shared only with your doctor."
            aria-label="Reason for your visit"
          />
        </div>
      ) : null}

      <div className="mt-5 rounded-xl border border-line bg-slate-50 p-4">
        {selection.date && selection.time ? (
          <p className="text-sm text-slate-700">
            <span className="font-semibold text-ink">{formatDate(selection.date, 'full')}</span> at{' '}
            <span className="font-semibold text-ink">{formatTimeRange(selection.time, selection.time).split(' - ')[0]}</span> with{' '}
            {doctor.fullName}
          </p>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" /> Select a date and a time slot to continue.
          </p>
        )}
        {isStaff ? (
          <p className="mt-3 text-sm text-amber-700">Appointments can only be booked with a patient account.</p>
        ) : (
          <Button
            className="mt-3"
            size="lg"
            fullWidth
            onClick={submit}
            loading={submitting}
            disabled={!selection.date || !selection.time}
            icon={isPatient ? CalendarCheck : LogIn}
          >
            {isPatient ? 'Confirm booking' : 'Sign in to book this slot'}
          </Button>
        )}
        <p className="mt-2 text-center text-xs text-muted">
          No payment is required to book. The doctor confirms each request.
        </p>
      </div>
    </div>
  );
}
