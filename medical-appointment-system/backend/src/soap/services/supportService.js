/**
 * SupportService - operations the user interface needs around the six core
 * services: specializations for filters, notifications, a doctor's patient
 * list and statistics, public statistics and the contact form.
 */
import { defineOperation } from '../operation.js';
import { v, z } from '../../business/validation.js';
import { resolveDoctorId } from '../../business/access.js';
import { isUpcoming } from '../../business/appointmentRules.js';
import { presentPatient } from '../../business/presenters.js';
import { logActivity } from '../../business/events.js';
import { listSpecializationsWithCounts } from './adminService.js';
import { notificationRepository } from '../../repositories/notificationRepository.js';
import { appointmentRepository } from '../../repositories/appointmentRepository.js';
import { patientRepository } from '../../repositories/patientRepository.js';
import { doctorRepository } from '../../repositories/doctorRepository.js';
import { specializationRepository } from '../../repositories/specializationRepository.js';
import { settingsRepository } from '../../repositories/settingsRepository.js';
import { errors } from '../../utils/errors.js';
import { addDays, dayCodeOf, today } from '../../utils/dateTime.js';
import { APPOINTMENT_STATUSES, DAYS_OF_WEEK } from '../definitions/contract.js';

const DAY_LABELS = { MON: 'Mon', TUE: 'Tue', WED: 'Wed', THU: 'Thu', FRI: 'Fri', SAT: 'Sat', SUN: 'Sun' };

export const supportService = {
  GetSpecializations: defineOperation('GetSpecializations', {
    handler: async () => {
      const specializations = await listSpecializationsWithCounts();
      return { message: `${specializations.length} specialization(s)`, total: specializations.length, specializations };
    },
  }),

  GetPublicStatistics: defineOperation('GetPublicStatistics', {
    handler: async () => {
      const [doctors, patients, appointments, specializations] = await Promise.all([
        doctorRepository.listActive(),
        patientRepository.collection.count().get(),
        appointmentRepository.collection.count().get(),
        specializationRepository.collection.count().get(),
      ]);
      return {
        statistics: {
          totalDoctors: doctors.length,
          totalPatients: patients.data().count,
          totalAppointments: appointments.data().count,
          totalSpecializations: specializations.data().count,
        },
      };
    },
  }),

  GetNotifications: defineOperation('GetNotifications', {
    schema: z.object({ unreadOnly: v.boolean.optional() }),
    handler: async ({ unreadOnly }, { auth }) => {
      const all = await notificationRepository.listForUser(auth.uid);
      const unreadCount = all.filter((item) => !item.isRead).length;
      const notifications = unreadOnly ? all.filter((item) => !item.isRead) : all;
      return { message: `${unreadCount} unread`, total: notifications.length, unreadCount, notifications };
    },
  }),

  MarkNotificationRead: defineOperation('MarkNotificationRead', {
    schema: z
      .object({ notificationId: v.id('Notification ID').optional(), all: v.boolean.optional() })
      .refine((value) => value.all === true || value.notificationId, 'Provide a notificationId or set all to true'),
    handler: async ({ notificationId, all }, { auth }) => {
      if (all) {
        await notificationRepository.markAllRead(auth.uid);
      } else {
        const notification = await notificationRepository.get(notificationId);
        // A notification that belongs to someone else is reported as missing.
        if (!notification || notification.userId !== auth.uid) throw errors.notFound('Notification');
        if (!notification.isRead) await notificationRepository.update(notificationId, { isRead: true });
      }
      const remaining = await notificationRepository.listForUser(auth.uid);
      return {
        message: all ? 'All notifications marked as read' : 'Notification marked as read',
        unreadCount: remaining.filter((item) => !item.isRead).length,
      };
    },
  }),

  GetDoctorPatients: defineOperation('GetDoctorPatients', {
    handler: async (_input, { auth }) => {
      const appointments = await appointmentRepository.listByDoctor(auth.doctorId);
      const summary = new Map();
      appointments.forEach((appointment) => {
        const entry = summary.get(appointment.patientId) || { total: 0, last: '' };
        entry.total += 1;
        if (appointment.appointmentDate > entry.last) entry.last = appointment.appointmentDate;
        summary.set(appointment.patientId, entry);
      });

      const records = await patientRepository.getMany([...summary.keys()]);
      const patients = [...records.values()]
        .map((patient) =>
          presentPatient(patient, {
            totalAppointments: summary.get(patient.patientId).total,
            lastAppointmentDate: summary.get(patient.patientId).last,
          }),
        )
        .sort((a, b) => a.fullName.localeCompare(b.fullName));
      return { message: `${patients.length} patient(s)`, total: patients.length, patients };
    },
  }),

  GetDoctorStatistics: defineOperation('GetDoctorStatistics', {
    schema: z.object({ doctorId: v.id('Doctor ID').optional() }),
    handler: async ({ doctorId }, { auth }) => {
      const resolvedId = resolveDoctorId(auth, doctorId);
      if (auth.role === 'admin' && !(await doctorRepository.get(resolvedId))) throw errors.notFound('Doctor');
      const appointments = await appointmentRepository.listByDoctor(resolvedId);

      const todayDate = today();
      const count = (status) => appointments.filter((appointment) => appointment.status === status).length;
      const occupying = (appointment) => !['CANCELLED', 'REJECTED'].includes(appointment.status);

      // Current week, Monday to Sunday, in the hospital timezone.
      const mondayOffset = DAYS_OF_WEEK.indexOf(dayCodeOf(todayDate));
      const monday = addDays(todayDate, -mondayOffset);
      const weeklyAppointments = DAYS_OF_WEEK.map((day, index) => {
        const date = addDays(monday, index);
        return {
          label: DAY_LABELS[day],
          count: appointments.filter((appointment) => appointment.appointmentDate === date && occupying(appointment)).length,
        };
      });

      return {
        statistics: {
          todayAppointments: appointments.filter(
            (appointment) => appointment.appointmentDate === todayDate && occupying(appointment),
          ).length,
          pendingRequests: appointments.filter((appointment) => appointment.status === 'PENDING' && isUpcoming(appointment)).length,
          upcomingAppointments: appointments.filter(
            (appointment) => appointment.status === 'CONFIRMED' && isUpcoming(appointment),
          ).length,
          completedAppointments: count('COMPLETED'),
          cancelledAppointments: count('CANCELLED') + count('REJECTED'),
          noShowAppointments: count('NO_SHOW'),
          totalAppointments: appointments.length,
          totalPatients: new Set(appointments.map((appointment) => appointment.patientId)).size,
          weeklyAppointments,
          statusBreakdown: APPOINTMENT_STATUSES.map((status) => ({ label: status, count: count(status) })),
        },
      };
    },
  }),

  SubmitContactMessage: defineOperation('SubmitContactMessage', {
    schema: z.object({
      fullName: v.fullName,
      email: v.email,
      subject: v.text('Subject', 3, 120),
      message: v.text('Message', 10, 2000),
    }),
    handler: async (input, { auth }) => {
      const reference = await settingsRepository.addContactMessage(input);
      await logActivity(auth, 'CONTACT_MESSAGE', `Contact form message from ${input.fullName} <${input.email}>: ${input.subject}`);
      return { message: 'Thank you. Your message has been received and we will get back to you soon.', reference };
    },
  }),
};
