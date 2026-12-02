/**
 * Appointment building blocks shared by the three dashboards:
 *
 *   <AppointmentCard appointment={a} perspective="patient" actions={<Button .../>} onOpen={() => ...} />
 *   <AppointmentDetailsModal appointment={a} open onClose={...} perspective="doctor" footer={...} />
 *   <CancelAppointmentDialog appointment={a} open onClose={...} onDone={refetch} requireReason />
 *   <RejectAppointmentDialog appointment={a} open onClose={...} onDone={refetch} />
 *   <RescheduleModal appointment={a} open onClose={...} onDone={refetch} />
 *
 * `perspective` decides whose name leads: a patient sees the doctor, staff see the patient.
 */
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarDays, Clock, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { SlotPicker } from './SlotPicker';
import { Avatar, Button, ConfirmDialog, DetailItem, Modal, StatusBadge, Textarea } from '../common';
import { appointmentApi, doctorApi } from '../../services/api';
import { usePlatformSettings } from '../../hooks/usePlatformSettings';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { formatDate, formatDateTime, formatTimeRange, relativeDay } from '../../utils/format';

const leadOf = (appointment, perspective) =>
  perspective === 'patient'
    ? { name: appointment.doctorName || 'Doctor', detail: appointment.specializationName }
    : { name: appointment.patientName || 'Patient', detail: appointment.patientPhone || appointment.patientEmail };

/** Card for one appointment. `actions` is rendered at the bottom (buttons). */
export function AppointmentCard({ appointment, perspective = 'patient', actions, onOpen }) {
  const lead = leadOf(appointment, perspective);
  return (
    <motion.article
      className="flex h-full flex-col rounded-2xl border border-line bg-white p-5 shadow-card"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={onOpen} disabled={!onOpen} className="flex min-w-0 items-center gap-3 text-left disabled:cursor-default">
          <Avatar name={lead.name} size="md" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-ink">{lead.name}</span>
            <span className="block truncate text-xs text-muted">{lead.detail || appointment.appointmentId}</span>
          </span>
        </button>
        <StatusBadge status={appointment.status} />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
          <div className="min-w-0">
            <dt className="sr-only">Date</dt>
            <dd className="truncate font-medium text-ink">{relativeDay(appointment.appointmentDate)}</dd>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
          <div className="min-w-0">
            <dt className="sr-only">Time</dt>
            <dd className="truncate font-medium text-ink">{formatTimeRange(appointment.startTime, appointment.endTime)}</dd>
          </div>
        </div>
      </dl>

      {appointment.reason ? (
        <p className="mt-3 flex items-start gap-2 text-sm text-slate-600">
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span className="line-clamp-2">{appointment.reason}</span>
        </p>
      ) : null}
      {appointment.statusReason && ['REJECTED', 'CANCELLED'].includes(appointment.status) ? (
        <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">Reason: {appointment.statusReason}</p>
      ) : null}

      <p className="mt-3 text-xs text-muted">
        {appointment.appointmentId} - booked {formatDateTime(appointment.createdAt)}
      </p>
      {actions ? <div className="mt-auto flex flex-wrap gap-2 pt-4">{actions}</div> : null}
    </motion.article>
  );
}

/** Everything known about one appointment. `footer` holds the action buttons. */
export function AppointmentDetailsModal({ appointment, open, onClose, perspective = 'patient', footer }) {
  if (!appointment) return null;
  const staff = perspective !== 'patient';
  return (
    <Modal open={open} onClose={onClose} size="lg" title={`Appointment ${appointment.appointmentId}`} description={`Booked ${formatDateTime(appointment.createdAt)}`} footer={footer}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
        <div>
          <p className="font-display text-lg font-bold">{formatDate(appointment.appointmentDate, 'full')}</p>
          <p className="text-sm text-slate-600">{formatTimeRange(appointment.startTime, appointment.endTime)} (Sri Lanka time)</p>
        </div>
        <StatusBadge status={appointment.status} />
      </div>
      <dl className="grid gap-5 sm:grid-cols-2">
        <DetailItem label="Doctor">{appointment.doctorName}</DetailItem>
        <DetailItem label="Specialization">{appointment.specializationName}</DetailItem>
        <DetailItem label="Patient">{appointment.patientName}</DetailItem>
        {staff ? <DetailItem label="Patient contact">{[appointment.patientPhone, appointment.patientEmail].filter(Boolean).join(' / ')}</DetailItem> : null}
        <DetailItem label="Reason for visit" className="sm:col-span-2">{appointment.reason}</DetailItem>
        {appointment.statusReason ? (
          <DetailItem label={appointment.status === 'REJECTED' ? 'Reason for rejection' : 'Reason for cancellation'} className="sm:col-span-2">
            {appointment.statusReason}
          </DetailItem>
        ) : null}
        {staff && appointment.doctorNotes ? <DetailItem label="Doctor notes" className="sm:col-span-2">{appointment.doctorNotes}</DetailItem> : null}
        <DetailItem label="Last updated">{formatDateTime(appointment.updatedAt)}</DetailItem>
      </dl>
    </Modal>
  );
}

/** Asks for confirmation (and a reason) and calls CancelAppointment. */
export function CancelAppointmentDialog({ appointment, open, onClose, onDone, requireReason = false }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open]);

  const confirm = async () => {
    if (requireReason && reason.trim().length < 3) {
      setError('Please give a short reason for the cancellation.');
      return;
    }
    setBusy(true);
    try {
      const response = await appointmentApi.cancel(appointment.appointmentId, reason.trim());
      toast.success('Appointment cancelled', { description: 'The time slot is available again.' });
      onDone?.(response.appointment);
      onClose();
    } catch (fault) {
      toast.error(fault.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={confirm}
      loading={busy}
      title="Cancel this appointment?"
      message={
        appointment
          ? `${formatDate(appointment.appointmentDate, 'full')} at ${formatTimeRange(appointment.startTime, appointment.endTime)}. This cannot be undone.`
          : ''
      }
      confirmLabel="Cancel appointment"
      cancelLabel="Keep appointment"
    >
      <Textarea
        label={requireReason ? 'Reason (shared with the patient)' : 'Reason (optional)'}
        required={requireReason}
        rows={2}
        maxLength={300}
        value={reason}
        onChange={(event) => {
          setReason(event.target.value);
          setError('');
        }}
        error={error}
      />
    </ConfirmDialog>
  );
}

/** Asks for the mandatory reason and calls RejectAppointment. */
export function RejectAppointmentDialog({ appointment, open, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open]);

  const confirm = async () => {
    if (reason.trim().length < 3) {
      setError('Please tell the patient why the request is declined.');
      return;
    }
    setBusy(true);
    try {
      const response = await appointmentApi.reject(appointment.appointmentId, reason.trim());
      toast.success('Appointment request rejected', { description: 'The patient has been notified.' });
      onDone?.(response.appointment);
      onClose();
    } catch (fault) {
      toast.error(fault.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={confirm}
      loading={busy}
      title="Reject this request?"
      message={
        appointment
          ? `${appointment.patientName || 'The patient'} asked for ${formatDate(appointment.appointmentDate, 'full')} at ${formatTimeRange(appointment.startTime, appointment.endTime)}.`
          : ''
      }
      confirmLabel="Reject request"
      cancelLabel="Go back"
    >
      <Textarea
        label="Reason (shared with the patient)"
        required
        rows={2}
        maxLength={300}
        value={reason}
        onChange={(event) => {
          setReason(event.target.value);
          setError('');
        }}
        error={error}
        placeholder="For example: I am not available at that time, please choose another slot."
      />
    </ConfirmDialog>
  );
}

/** Moves an appointment to another free slot of the same doctor (UpdateAppointment). */
export function RescheduleModal({ appointment, open, onClose, onDone }) {
  const settings = usePlatformSettings();
  const [selection, setSelection] = useState({ date: '', time: '' });
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const doctorId = appointment?.doctorId;
  const doctor = useSoapQuery(() => doctorApi.get(doctorId), [doctorId], { enabled: Boolean(open && doctorId) });

  useEffect(() => {
    if (open) setSelection({ date: '', time: '' });
  }, [open]);

  const save = async () => {
    setBusy(true);
    try {
      const response = await appointmentApi.update(appointment.appointmentId, {
        appointmentDate: selection.date,
        appointmentTime: selection.time,
      });
      toast.success('Appointment rescheduled', { description: 'The doctor will confirm the new time.' });
      onDone?.(response.appointment);
      onClose();
    } catch (fault) {
      toast.error(fault.message);
      setSelection((current) => ({ ...current, time: '' }));
      setRefreshKey((value) => value + 1);
    } finally {
      setBusy(false);
    }
  };

  if (!appointment) return null;
  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      size="lg"
      title="Reschedule appointment"
      description={`Currently ${formatDate(appointment.appointmentDate)} at ${formatTimeRange(appointment.startTime, appointment.endTime)} with ${appointment.doctorName || 'the doctor'}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Keep current time
          </Button>
          <Button onClick={save} loading={busy} disabled={!selection.date || !selection.time}>
            Move appointment
          </Button>
        </>
      }
    >
      <SlotPicker
        doctorId={appointment.doctorId}
        workingDays={doctor.data?.availability?.workingDays || doctor.data?.doctor?.workingDays || []}
        blockedDates={doctor.data?.availability?.blockedDates}
        date={selection.date}
        time={selection.time}
        onChange={setSelection}
        maxDays={settings.maxAdvanceBookingDays}
        refreshKey={refreshKey}
      />
      <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
        After rescheduling, the appointment returns to &quot;Pending&quot; until the doctor confirms the new time.
      </p>
    </Modal>
  );
}
