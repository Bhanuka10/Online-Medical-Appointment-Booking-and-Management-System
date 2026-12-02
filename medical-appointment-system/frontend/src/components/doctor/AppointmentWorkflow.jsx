/**
 * Everything a staff member (doctor or administrator) can do with one
 * appointment, in one hook:
 *
 *   const workflow = useAppointmentWorkflow(refetch, { allowReschedule: isAdmin });
 *   <Button onClick={() => workflow.open(appointment)}>Details</Button>
 *   {workflow.actionsFor(appointment)}   // the buttons valid for its status and time
 *   {workflow.dialogs}                   // render once per page
 *
 * The rules mirror backend/src/business/appointmentRules.js:
 *   PENDING   -> Confirm (until the slot has ended), Reject
 *   CONFIRMED -> Complete / No-show (after the start time), Cancel, Notes
 *   COMPLETED -> Notes
 * The server enforces them again for every request.
 */
import { CalendarX2, Check, CircleCheck, NotebookPen, RotateCcw, UserX, X } from 'lucide-react';
import {
  AppointmentDetailsModal,
  CancelAppointmentDialog,
  RejectAppointmentDialog,
  RescheduleModal,
} from '../appointments/AppointmentParts';
import { CompleteAppointmentModal, NoShowDialog, NotesModal } from './AppointmentActions';
import { hasEnded, hasStarted, useConfirmAppointment, useDialog } from './appointmentHelpers';
import { Button } from '../common';

export function useAppointmentWorkflow(onDone, { allowReschedule = false } = {}) {
  const details = useDialog();
  const reject = useDialog();
  const cancel = useDialog();
  const complete = useDialog();
  const noShow = useDialog();
  const notes = useDialog();
  const reschedule = useDialog();
  const { confirmingId, confirm } = useConfirmAppointment(onDone);

  /** Runs an action from inside the details dialog: close it first, then open the next one. */
  const from = (dialog) => (appointment) => {
    details.close();
    dialog.show(appointment);
  };

  /**
   * Buttons for one appointment. `inDetails` is used for the footer of the
   * details dialog; `size` is passed to every button.
   */
  const actionsFor = (appointment, { size = 'sm', inDetails = false } = {}) => {
    const via = (dialog) => (inDetails ? from(dialog) : dialog.show);
    const stop = (handler) => (event) => {
      event?.stopPropagation?.();
      handler(appointment);
    };
    const buttons = [];

    if (appointment.status === 'PENDING') {
      if (!hasEnded(appointment)) {
        buttons.push(
          <Button
            key="confirm"
            size={size}
            icon={Check}
            loading={confirmingId === appointment.appointmentId}
            onClick={stop(async (item) => {
              await confirm(item);
              if (inDetails) details.close();
            })}
          >
            Confirm
          </Button>,
        );
      }
      buttons.push(
        <Button key="reject" size={size} variant="dangerOutline" icon={X} onClick={stop(via(reject))}>
          Reject
        </Button>,
      );
    }

    if (appointment.status === 'CONFIRMED') {
      if (hasStarted(appointment)) {
        buttons.push(
          <Button key="complete" size={size} variant="secondary" icon={CircleCheck} onClick={stop(via(complete))}>
            Complete
          </Button>,
          <Button key="noshow" size={size} variant="outline" icon={UserX} onClick={stop(via(noShow))}>
            No-show
          </Button>,
        );
      } else {
        buttons.push(
          <Button key="notes" size={size} variant="outline" icon={NotebookPen} onClick={stop(via(notes))}>
            Notes
          </Button>,
        );
      }
    }

    if (['PENDING', 'CONFIRMED'].includes(appointment.status) && allowReschedule && !hasStarted(appointment)) {
      buttons.push(
        <Button key="reschedule" size={size} variant="subtle" icon={RotateCcw} onClick={stop(via(reschedule))}>
          Reschedule
        </Button>,
      );
    }

    if (appointment.status === 'CONFIRMED') {
      buttons.push(
        <Button key="cancel" size={size} variant="dangerOutline" icon={CalendarX2} onClick={stop(via(cancel))}>
          Cancel
        </Button>,
      );
    }

    if (appointment.status === 'COMPLETED') {
      buttons.push(
        <Button key="notes" size={size} variant="outline" icon={NotebookPen} onClick={stop(via(notes))}>
          {appointment.doctorNotes ? 'Edit notes' : 'Add notes'}
        </Button>,
      );
    }
    return buttons;
  };

  const footerActions = details.item ? actionsFor(details.item, { size: 'md', inDetails: true }) : [];
  const dialogs = (
    <>
      <AppointmentDetailsModal
        appointment={details.item}
        open={details.open}
        onClose={details.close}
        perspective="staff"
        footer={footerActions.length > 0 ? footerActions : null}
      />
      <RejectAppointmentDialog appointment={reject.item} open={reject.open} onClose={reject.close} onDone={onDone} />
      <CancelAppointmentDialog appointment={cancel.item} open={cancel.open} onClose={cancel.close} onDone={onDone} requireReason />
      <CompleteAppointmentModal appointment={complete.item} open={complete.open} onClose={complete.close} onDone={onDone} />
      <NoShowDialog appointment={noShow.item} open={noShow.open} onClose={noShow.close} onDone={onDone} />
      <NotesModal appointment={notes.item} open={notes.open} onClose={notes.close} onDone={onDone} />
      {allowReschedule ? (
        <RescheduleModal appointment={reschedule.item} open={reschedule.open} onClose={reschedule.close} onDone={onDone} />
      ) : null}
    </>
  );

  return { open: details.show, actionsFor, dialogs };
}
