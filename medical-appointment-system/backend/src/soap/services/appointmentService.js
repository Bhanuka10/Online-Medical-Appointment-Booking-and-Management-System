/**
 * AppointmentService - booking, reading and the appointment life cycle.
 */
import { defineOperation } from '../operation.js';
import { v, z } from '../../business/validation.js';
import { resolveDoctorId, resolvePatientId } from '../../business/access.js';
import { bookAppointment, updateAppointment } from '../../business/booking.js';
import { changeAppointmentStatus, describeWhen } from '../../business/appointmentActions.js';
import { assertCanView } from '../../business/appointmentRules.js';
import { byStartDescending, presentAppointment, presentAppointments } from '../../business/presenters.js';
import { logActivity, notify } from '../../business/events.js';
import { appointmentRepository } from '../../repositories/appointmentRepository.js';
import { patientRepository } from '../../repositories/patientRepository.js';
import { doctorRepository } from '../../repositories/doctorRepository.js';
import { errors } from '../../utils/errors.js';

const reasonForVisit = v.text('Reason for visit', 3, 500);
const dateRange = {
  dateFrom: v.date('Start date').optional(),
  dateTo: v.date('End date').optional(),
};

function inDateRange(appointment, { dateFrom, dateTo }) {
  if (dateFrom && appointment.appointmentDate < dateFrom) return false;
  if (dateTo && appointment.appointmentDate > dateTo) return false;
  return true;
}

function assertRangeOrder({ dateFrom, dateTo }) {
  if (dateFrom && dateTo && dateFrom > dateTo) {
    throw errors.validation('The start date must not be after the end date.', [
      { field: 'dateTo', message: 'End date must be on or after the start date' },
    ]);
  }
}

/** Shared by Confirm / Reject / Cancel / Complete / NoShow. */
function statusOperation(operationName, actionName, schema, successMessage) {
  return defineOperation(operationName, {
    schema,
    handler: async ({ appointmentId, reason, doctorNotes }, { auth }) => {
      if (actionName === 'CANCEL' && auth.role !== 'patient' && !reason) {
        throw errors.validation('Please give the patient a reason for the cancellation.', [
          { field: 'reason', message: 'A reason is required' },
        ]);
      }
      const updated = await changeAppointmentStatus({ actionName, appointmentId, auth, reason, doctorNotes });
      return {
        message: successMessage,
        appointmentId: updated.appointmentId,
        status: updated.status,
        appointment: await presentAppointment(updated, auth.role),
      };
    },
  });
}

export const appointmentService = {
  BookAppointment: defineOperation('BookAppointment', {
    schema: z.object({
      doctorId: v.id('Doctor ID'),
      appointmentDate: v.date('Appointment date'),
      appointmentTime: v.time('Appointment time'),
      reason: reasonForVisit,
    }),
    handler: async ({ doctorId, appointmentDate, appointmentTime, reason }, { auth }) => {
      // The patient is always the authenticated caller - a patientId is not even part of the request.
      const patient = await patientRepository.get(auth.patientId);
      if (!patient) throw errors.notFound('Patient profile');

      const { appointment, doctor } = await bookAppointment({
        patient,
        doctorId,
        date: appointmentDate,
        time: appointmentTime,
        reason,
      });

      const when = describeWhen(appointment);
      await Promise.all([
        notify(patient.uid, {
          title: 'Appointment request sent',
          message: `Your request to see ${doctor.fullName} on ${when} is waiting for the doctor's confirmation.`,
          type: 'APPOINTMENT_BOOKED',
        }),
        notify(doctor.uid, {
          title: 'New appointment request',
          message: `${patient.fullName} requested an appointment on ${when}.`,
          type: 'APPOINTMENT_REQUEST',
        }),
        logActivity(
          auth,
          'APPOINTMENT_BOOKED',
          `${patient.fullName} booked ${appointment.appointmentId} with ${doctor.fullName} on ${appointmentDate} ${appointmentTime}`,
        ),
      ]);

      return {
        message: 'Appointment booked successfully',
        appointmentId: appointment.appointmentId,
        status: appointment.status,
        appointment: await presentAppointment(appointment, auth.role),
      };
    },
  }),

  GetAppointmentById: defineOperation('GetAppointmentById', {
    schema: z.object({ appointmentId: v.id('Appointment ID') }),
    handler: async ({ appointmentId }, { auth }) => {
      const appointment = await appointmentRepository.get(appointmentId);
      assertCanView(auth, appointment);
      return { appointment: await presentAppointment(appointment, auth.role) };
    },
  }),

  GetAllAppointments: defineOperation('GetAllAppointments', {
    schema: z.object({
      status: v.appointmentStatus.optional(),
      doctorId: v.id('Doctor ID').optional(),
      patientId: v.id('Patient ID').optional(),
      ...dateRange,
      query: v.optionalText('Search text', 100),
    }),
    handler: async (filters, { auth }) => {
      assertRangeOrder(filters);
      // Start from the most selective indexed query, then refine in memory.
      let appointments;
      if (filters.doctorId) appointments = await appointmentRepository.listByDoctor(filters.doctorId);
      else if (filters.patientId) appointments = await appointmentRepository.listByPatient(filters.patientId);
      else appointments = await appointmentRepository.list();

      appointments = appointments.filter(
        (appointment) =>
          (!filters.status || appointment.status === filters.status) &&
          (!filters.patientId || appointment.patientId === filters.patientId) &&
          inDateRange(appointment, filters),
      );

      let presented = await presentAppointments(appointments.sort(byStartDescending), auth.role);
      if (filters.query) {
        const words = filters.query.toLowerCase().split(/\s+/).filter(Boolean);
        presented = presented.filter((appointment) => {
          const haystack = `${appointment.appointmentId} ${appointment.patientName || ''} ${appointment.doctorName || ''} ${
            appointment.specializationName || ''
          } ${appointment.reason || ''}`.toLowerCase();
          return words.every((word) => haystack.includes(word));
        });
      }
      return { message: `${presented.length} appointment(s) found`, total: presented.length, appointments: presented };
    },
  }),

  GetAppointmentsByPatient: defineOperation('GetAppointmentsByPatient', {
    schema: z.object({ patientId: v.id('Patient ID'), status: v.appointmentStatus.optional() }),
    handler: async ({ patientId, status }, { auth }) => {
      const resolvedId = resolvePatientId(auth, patientId);
      if (auth.role === 'admin' && !(await patientRepository.get(resolvedId))) throw errors.notFound('Patient');
      const all = await appointmentRepository.listByPatient(resolvedId);
      const filtered = all.filter((appointment) => !status || appointment.status === status).sort(byStartDescending);
      const appointments = await presentAppointments(filtered, auth.role);
      return { message: `${appointments.length} appointment(s) found`, total: appointments.length, appointments };
    },
  }),

  GetAppointmentsByDoctor: defineOperation('GetAppointmentsByDoctor', {
    schema: z.object({
      doctorId: v.id('Doctor ID').optional(),
      status: v.appointmentStatus.optional(),
      ...dateRange,
    }),
    handler: async ({ doctorId, status, ...range }, { auth }) => {
      assertRangeOrder(range);
      const resolvedId = resolveDoctorId(auth, doctorId);
      if (auth.role === 'admin' && !(await doctorRepository.get(resolvedId))) throw errors.notFound('Doctor');
      const all = await appointmentRepository.listByDoctor(resolvedId);
      const filtered = all
        .filter((appointment) => (!status || appointment.status === status) && inDateRange(appointment, range))
        .sort(byStartDescending);
      const appointments = await presentAppointments(filtered, auth.role);
      return { message: `${appointments.length} appointment(s) found`, total: appointments.length, appointments };
    },
  }),

  UpdateAppointment: defineOperation('UpdateAppointment', {
    schema: z.object({
      appointmentId: v.id('Appointment ID'),
      appointmentDate: v.date('Appointment date').optional(),
      appointmentTime: v.time('Appointment time').optional(),
      reason: reasonForVisit.optional(),
      doctorNotes: v.optionalText('Doctor notes', 2000),
    }),
    handler: async ({ appointmentId, ...changes }, { auth }) => {
      const { appointment, rescheduled, previous } = await updateAppointment({ appointmentId, auth, changes });

      if (rescheduled) {
        const [doctor, patient] = await Promise.all([
          doctorRepository.get(appointment.doctorId),
          patientRepository.get(appointment.patientId),
        ]);
        const when = describeWhen(appointment);
        await Promise.all([
          notify(appointment.doctorUid, {
            title: 'Appointment rescheduled',
            message: `${patient?.fullName || 'A patient'} moved the appointment from ${describeWhen(previous)} to ${when}. It needs your confirmation again.`,
            type: 'APPOINTMENT_RESCHEDULED',
          }),
          notify(appointment.patientUid, {
            title: 'Appointment rescheduled',
            message: `Your appointment with ${doctor?.fullName || 'the doctor'} was moved to ${when} and is waiting for confirmation.`,
            type: 'APPOINTMENT_RESCHEDULED',
          }),
          logActivity(
            auth,
            'APPOINTMENT_RESCHEDULED',
            `Appointment ${appointmentId} moved from ${previous.appointmentDate} ${previous.startTime} to ${appointment.appointmentDate} ${appointment.startTime}`,
          ),
        ]);
      } else {
        await logActivity(auth, 'APPOINTMENT_UPDATED', `Appointment ${appointmentId} was updated`);
      }

      return {
        message: rescheduled ? 'Appointment rescheduled and awaiting confirmation' : 'Appointment updated',
        appointment: await presentAppointment(appointment, auth.role),
      };
    },
  }),

  CancelAppointment: statusOperation(
    'CancelAppointment',
    'CANCEL',
    z.object({ appointmentId: v.id('Appointment ID'), reason: v.optionalText('Reason', 300) }),
    'Appointment cancelled successfully',
  ),

  ConfirmAppointment: statusOperation(
    'ConfirmAppointment',
    'CONFIRM',
    z.object({ appointmentId: v.id('Appointment ID') }),
    'Appointment confirmed successfully',
  ),

  RejectAppointment: statusOperation(
    'RejectAppointment',
    'REJECT',
    z.object({ appointmentId: v.id('Appointment ID'), reason: v.text('Reason', 3, 300) }),
    'Appointment rejected',
  ),

  CompleteAppointment: statusOperation(
    'CompleteAppointment',
    'COMPLETE',
    z.object({ appointmentId: v.id('Appointment ID'), doctorNotes: v.optionalText('Doctor notes', 2000) }),
    'Appointment marked as completed',
  ),

  MarkAppointmentNoShow: statusOperation(
    'MarkAppointmentNoShow',
    'NO_SHOW',
    z.object({ appointmentId: v.id('Appointment ID') }),
    'Appointment marked as no-show',
  ),
};
