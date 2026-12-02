/**
 * Doctor-side appointment dialogs and cells:
 *
 *   <PatientCell appointment={a} />
 *   <CompleteAppointmentModal appointment={a} open onClose={...} onDone={refetch} />   CompleteAppointment
 *   <NoShowDialog appointment={a} open onClose={...} onDone={refetch} />               MarkAppointmentNoShow
 *   <NotesModal appointment={a} open onClose={...} onDone={refetch} />                 UpdateAppointment (doctorNotes)
 */
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Avatar, Button, ConfirmDialog, Modal, Textarea } from '../common';
import { appointmentApi } from '../../services/api';
import { formatDate, formatTimeRange } from '../../utils/format';

const NOTES_MAX = 2000;

const whenOf = (appointment) =>
  `${formatDate(appointment.appointmentDate, 'full')}, ${formatTimeRange(appointment.startTime, appointment.endTime)}`;

/** Avatar, patient name and a second line (phone by default). */
export function PatientCell({ appointment, detail }) {
  const name = appointment.patientName || 'Patient';
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={name} size="sm" />
      <div className="min-w-0">
        <p className="truncate font-semibold text-ink">{name}</p>
        <p className="truncate text-xs text-muted">{detail ?? (appointment.patientPhone || appointment.patientId)}</p>
      </div>
    </div>
  );
}

/** Marks a confirmed appointment as completed, with optional consultation notes. */
export function CompleteAppointmentModal({ appointment, open, onClose, onDone }) {
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setNotes(appointment?.doctorNotes || '');
  }, [open, appointment]);

  if (!appointment) return null;

  const save = async () => {
    setBusy(true);
    try {
      const response = await appointmentApi.complete(appointment.appointmentId, notes.trim());
      toast.success('Appointment completed', { description: `${appointment.patientName || 'The patient'} has been notified.` });
      onDone?.(response.appointment);
      onClose();
    } catch (fault) {
      toast.error(fault.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title="Complete appointment"
      description={`${appointment.patientName || 'Patient'} - ${whenOf(appointment)}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Not yet
          </Button>
          <Button onClick={save} loading={busy}>
            Mark as completed
          </Button>
        </>
      }
    >
      <Textarea
        label="Consultation notes (optional)"
        rows={5}
        maxLength={NOTES_MAX}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        placeholder="Summary of the visit, advice given, follow-up needed..."
        hint="Visible to you and the hospital administration only. Use fictional data in this demonstration system."
      />
    </Modal>
  );
}

/** Confirms and records that the patient did not attend. */
export function NoShowDialog({ appointment, open, onClose, onDone }) {
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try {
      const response = await appointmentApi.markNoShow(appointment.appointmentId);
      toast.success('Marked as no-show');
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
      title="Mark as no-show?"
      message={
        appointment
          ? `${appointment.patientName || 'The patient'} did not attend the appointment on ${whenOf(appointment)}. This cannot be undone.`
          : ''
      }
      confirmLabel="Mark as no-show"
      cancelLabel="Go back"
    />
  );
}

/** Adds or edits the doctor's notes on a confirmed or completed appointment. */
export function NotesModal({ appointment, open, onClose, onDone }) {
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setNotes(appointment?.doctorNotes || '');
  }, [open, appointment]);

  if (!appointment) return null;
  const unchanged = notes.trim() === (appointment.doctorNotes || '').trim();

  const save = async () => {
    setBusy(true);
    try {
      const response = await appointmentApi.update(appointment.appointmentId, { doctorNotes: notes.trim() });
      toast.success('Notes saved');
      onDone?.(response.appointment);
      onClose();
    } catch (fault) {
      toast.error(fault.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title={appointment.doctorNotes ? 'Edit notes' : 'Add notes'}
      description={`${appointment.patientName || 'Patient'} - ${whenOf(appointment)}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={save} loading={busy} disabled={unchanged || notes.trim().length === 0}>
            Save notes
          </Button>
        </>
      }
    >
      <Textarea
        label="Doctor notes"
        rows={6}
        maxLength={NOTES_MAX}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        placeholder="Preparation, observations, follow-up..."
        hint="Visible to you and the hospital administration only."
      />
    </Modal>
  );
}
