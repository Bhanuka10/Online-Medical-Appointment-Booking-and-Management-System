/**
 * AdminService - dashboards, user management, specializations, audit log,
 * analytics and platform settings. Everything except GetPlatformSettings
 * requires the "admin" role.
 */
import { defineOperation } from '../operation.js';
import { v, z } from '../../business/validation.js';
import {
  byStartDescending,
  presentAppointments,
  presentDoctors,
  presentPatient,
} from '../../business/presenters.js';
import { matchesDoctorQuery } from './doctorService.js';
import { logActivity } from '../../business/events.js';
import { doctorRepository } from '../../repositories/doctorRepository.js';
import { patientRepository } from '../../repositories/patientRepository.js';
import { appointmentRepository } from '../../repositories/appointmentRepository.js';
import { specializationRepository } from '../../repositories/specializationRepository.js';
import { activityLogRepository } from '../../repositories/activityLogRepository.js';
import { settingsRepository } from '../../repositories/settingsRepository.js';
import { generateId } from '../../repositories/counterRepository.js';
import { now } from '../../repositories/baseRepository.js';
import { errors } from '../../utils/errors.js';
import { dayCodeOf, today } from '../../utils/dateTime.js';
import { APPOINTMENT_STATUSES, DAYS_OF_WEEK } from '../definitions/contract.js';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_LABELS = { MON: 'Mon', TUE: 'Tue', WED: 'Wed', THU: 'Thu', FRI: 'Fri', SAT: 'Sat', SUN: 'Sun' };

const countBy = (items, keyOf) =>
  items.reduce((counts, item) => {
    const key = keyOf(item);
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts;
  }, new Map());

const percentage = (part, whole) => (whole === 0 ? 0 : Math.round((part / whole) * 1000) / 10);

/** 'YYYY-MM' keys from `from` to `to`, inclusive. */
function monthKeysBetween(from, to) {
  const keys = [];
  let [year, month] = from.split('-').map(Number);
  const [endYear, endMonth] = to.split('-').map(Number);
  while (year < endYear || (year === endYear && month <= endMonth)) {
    keys.push(`${year}-${String(month).padStart(2, '0')}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return keys;
}

const monthLabel = (key) => {
  const [year, month] = key.split('-').map(Number);
  return `${MONTH_NAMES[month - 1]} ${year}`;
};

/** The month `count` months before the given 'YYYY-MM'. */
function monthsBefore(key, count) {
  const [year, month] = key.split('-').map(Number);
  const index = year * 12 + (month - 1) - count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

const matchesText = (text, query) =>
  query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => text.toLowerCase().includes(word));

const specializationFields = {
  name: v.text('Name', 2, 60),
  description: v.optionalText('Description', 300),
  icon: z
    .string()
    .trim()
    .max(40, 'Icon name is too long')
    .regex(/^[A-Za-z0-9-]*$/, 'Icon must be an icon name such as "heart-pulse"')
    .optional(),
};

async function listSpecializationsWithCounts() {
  const [specializations, doctors] = await Promise.all([
    specializationRepository.listSorted(),
    doctorRepository.listActive(),
  ]);
  const counts = countBy(doctors, (doctor) => doctor.specializationId);
  return specializations.map((item) => ({ ...item, doctorCount: counts.get(item.specializationId) || 0 }));
}

async function assertNameIsFree(name, exceptId) {
  const all = await specializationRepository.list();
  const duplicate = all.find(
    (item) => item.name.toLowerCase() === name.toLowerCase() && item.specializationId !== exceptId,
  );
  if (duplicate) throw errors.conflict(`A specialization named "${duplicate.name}" already exists.`, 'DUPLICATE_NAME');
}

export { listSpecializationsWithCounts };

export const adminService = {
  GetDashboardStatistics: defineOperation('GetDashboardStatistics', {
    handler: async (_input, { auth }) => {
      const [patients, doctors, appointments, specializations] = await Promise.all([
        patientRepository.list(),
        doctorRepository.list(),
        appointmentRepository.list(),
        specializationRepository.list(),
      ]);
      const byStatus = countBy(appointments, (appointment) => appointment.status);
      const todayDate = today();

      const recentPatients = [...patients]
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        .slice(0, 6)
        .map((patient) => presentPatient(patient));
      const recentAppointments = await presentAppointments(
        [...appointments].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 8),
        auth.role,
      );

      return {
        statistics: {
          totalPatients: patients.length,
          totalDoctors: doctors.length,
          activeDoctors: doctors.filter((doctor) => doctor.accountStatus === 'ACTIVE').length,
          totalSpecializations: specializations.length,
          totalAppointments: appointments.length,
          todayAppointments: appointments.filter((appointment) => appointment.appointmentDate === todayDate).length,
          pendingAppointments: byStatus.get('PENDING') || 0,
          confirmedAppointments: byStatus.get('CONFIRMED') || 0,
          completedAppointments: byStatus.get('COMPLETED') || 0,
          cancelledAppointments: byStatus.get('CANCELLED') || 0,
          rejectedAppointments: byStatus.get('REJECTED') || 0,
          noShowAppointments: byStatus.get('NO_SHOW') || 0,
        },
        recentPatients,
        recentAppointments,
      };
    },
  }),

  GetAllPatients: defineOperation('GetAllPatients', {
    schema: z.object({ query: v.optionalText('Search text', 100), accountStatus: v.accountStatus.optional() }),
    handler: async ({ query, accountStatus }) => {
      const [patients, appointments] = await Promise.all([patientRepository.list(), appointmentRepository.list()]);
      const totals = countBy(appointments, (appointment) => appointment.patientId);
      const lastVisit = new Map();
      appointments.forEach((appointment) => {
        const previous = lastVisit.get(appointment.patientId);
        if (!previous || appointment.appointmentDate > previous) lastVisit.set(appointment.patientId, appointment.appointmentDate);
      });

      const result = patients
        .filter((patient) => !accountStatus || patient.accountStatus === accountStatus)
        .filter(
          (patient) =>
            !query || matchesText(`${patient.fullName} ${patient.email} ${patient.phone || ''} ${patient.patientId}`, query),
        )
        .sort((a, b) => a.fullName.localeCompare(b.fullName))
        .map((patient) =>
          presentPatient(patient, {
            totalAppointments: totals.get(patient.patientId) || 0,
            lastAppointmentDate: lastVisit.get(patient.patientId),
          }),
        );
      return { message: `${result.length} patient(s) found`, total: result.length, patients: result };
    },
  }),

  AdminGetAllDoctors: defineOperation('AdminGetAllDoctors', {
    schema: z.object({
      query: v.optionalText('Search text', 100),
      specializationId: v.id('Specialization').optional(),
      accountStatus: v.accountStatus.optional(),
    }),
    handler: async ({ query, specializationId, accountStatus }) => {
      let doctors = await presentDoctors(await doctorRepository.list(), { includePrivate: true });
      if (specializationId) doctors = doctors.filter((doctor) => doctor.specializationId === specializationId);
      if (accountStatus) doctors = doctors.filter((doctor) => doctor.accountStatus === accountStatus);
      if (query) {
        doctors = doctors.filter(
          (doctor) => matchesDoctorQuery(doctor, query) || matchesText(`${doctor.email || ''} ${doctor.phone || ''}`, query),
        );
      }
      return { message: `${doctors.length} doctor(s) found`, total: doctors.length, doctors };
    },
  }),

  ManageSpecializations: defineOperation('ManageSpecializations', {
    schema: z.object({
      action: v.specializationAction,
      specializationId: v.id('Specialization ID').optional(),
      name: specializationFields.name.optional(),
      description: specializationFields.description,
      icon: specializationFields.icon,
    }),
    handler: async ({ action, specializationId, name, description, icon }, { auth }) => {
      let specialization;
      let message;

      if (action === 'ADD') {
        if (!name) throw errors.validation('A name is required.', [{ field: 'name', message: 'Name is required' }]);
        await assertNameIsFree(name);
        const id = await generateId('specializations');
        const record = {
          specializationId: id,
          name,
          description: description || '',
          icon: icon || 'stethoscope',
          createdAt: now(),
        };
        await specializationRepository.create(id, record);
        specialization = await specializationRepository.get(id);
        message = `Specialization "${name}" added`;
        await logActivity(auth, 'SPECIALIZATION_ADDED', `Specialization ${name} (${id}) was added`);
      } else {
        if (!specializationId) {
          throw errors.validation('specializationId is required.', [
            { field: 'specializationId', message: 'Specialization ID is required' },
          ]);
        }
        const current = await specializationRepository.get(specializationId);
        if (!current) throw errors.notFound('Specialization');

        if (action === 'UPDATE') {
          const update = {};
          if (name !== undefined) {
            await assertNameIsFree(name, specializationId);
            update.name = name;
          }
          if (description !== undefined) update.description = description;
          if (icon !== undefined && icon !== '') update.icon = icon;
          if (Object.keys(update).length === 0) throw errors.validation('Provide at least one field to update.');
          await specializationRepository.update(specializationId, { ...update, updatedAt: now() });
          specialization = await specializationRepository.get(specializationId);
          message = `Specialization "${specialization.name}" updated`;
          await logActivity(auth, 'SPECIALIZATION_UPDATED', `Specialization ${specialization.name} (${specializationId}) was updated`);
        } else {
          const doctors = await doctorRepository.listBySpecialization(specializationId);
          const active = doctors.filter((doctor) => doctor.accountStatus === 'ACTIVE');
          if (active.length > 0) {
            throw errors.conflict(
              `"${current.name}" is assigned to ${active.length} active doctor(s) and cannot be deleted. Reassign or deactivate them first.`,
              'SPECIALIZATION_IN_USE',
            );
          }
          await specializationRepository.remove(specializationId);
          message = `Specialization "${current.name}" deleted`;
          await logActivity(auth, 'SPECIALIZATION_DELETED', `Specialization ${current.name} (${specializationId}) was deleted`);
        }
      }

      return { message, specialization, specializations: await listSpecializationsWithCounts() };
    },
  }),

  GetSystemActivityLogs: defineOperation('GetSystemActivityLogs', {
    schema: z.object({
      limit: v.int('Limit', 1, 500).optional(),
      action: v.optionalText('Action', 60),
      query: v.optionalText('Search text', 100),
    }),
    handler: async ({ limit = 200, action, query }) => {
      // Filters are applied to the most recent 500 entries.
      const recent = await activityLogRepository.listRecent(action || query ? 500 : limit);
      const logs = recent
        .filter((log) => !action || log.action === action)
        .filter((log) => !query || matchesText(`${log.description} ${log.userName || ''} ${log.action}`, query))
        .slice(0, limit);
      return { message: `${logs.length} log entr${logs.length === 1 ? 'y' : 'ies'}`, total: logs.length, logs };
    },
  }),

  GetAppointmentAnalytics: defineOperation('GetAppointmentAnalytics', {
    schema: z.object({ dateFrom: v.date('Start date').optional(), dateTo: v.date('End date').optional() }),
    handler: async ({ dateFrom, dateTo }) => {
      if (dateFrom && dateTo && dateFrom > dateTo) {
        throw errors.validation('The start date must not be after the end date.', [
          { field: 'dateTo', message: 'End date must be on or after the start date' },
        ]);
      }
      const [all, doctors, specializations] = await Promise.all([
        appointmentRepository.list(),
        doctorRepository.list(),
        specializationRepository.asMap(),
      ]);
      const appointments = all.filter(
        (appointment) =>
          (!dateFrom || appointment.appointmentDate >= dateFrom) && (!dateTo || appointment.appointmentDate <= dateTo),
      );
      const doctorsById = new Map(doctors.map((doctor) => [doctor.doctorId, doctor]));
      const total = appointments.length;

      // Bookings per month: the requested range, or the last six months by default.
      const currentMonth = today().slice(0, 7);
      const lastMonth = dateTo ? dateTo.slice(0, 7) : currentMonth;
      const firstMonth = dateFrom ? dateFrom.slice(0, 7) : monthsBefore(lastMonth, 5);
      const perMonth = countBy(appointments, (appointment) => appointment.appointmentDate.slice(0, 7));
      const monthlyBookings = monthKeysBetween(firstMonth, lastMonth)
        .slice(-24)
        .map((key) => ({ label: monthLabel(key), count: perMonth.get(key) || 0 }));

      const perStatus = countBy(appointments, (appointment) => appointment.status);
      const statusBreakdown = APPOINTMENT_STATUSES.map((status) => ({ label: status, count: perStatus.get(status) || 0 }));

      const perSpecialization = countBy(
        appointments,
        (appointment) => specializations.get(doctorsById.get(appointment.doctorId)?.specializationId)?.name || 'Unknown',
      );
      const bySpecialization = [...perSpecialization]
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count);

      const perDoctor = countBy(appointments, (appointment) => doctorsById.get(appointment.doctorId)?.fullName || appointment.doctorId);
      const byDoctor = [...perDoctor]
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);

      const perWeekday = countBy(appointments, (appointment) => dayCodeOf(appointment.appointmentDate));
      const byWeekday = DAYS_OF_WEEK.map((day) => ({ label: DAY_LABELS[day], count: perWeekday.get(day) || 0 }));

      return {
        totalAppointments: total,
        completionRate: percentage(perStatus.get('COMPLETED') || 0, total),
        cancellationRate: percentage((perStatus.get('CANCELLED') || 0) + (perStatus.get('REJECTED') || 0), total),
        noShowRate: percentage(perStatus.get('NO_SHOW') || 0, total),
        monthlyBookings,
        statusBreakdown,
        bySpecialization,
        byDoctor,
        byWeekday,
      };
    },
  }),

  GetPlatformSettings: defineOperation('GetPlatformSettings', {
    handler: async () => ({ settings: await settingsRepository.get() }),
  }),

  UpdatePlatformSettings: defineOperation('UpdatePlatformSettings', {
    schema: z.object({
      hospitalName: v.text('Hospital name', 2, 80).optional(),
      tagline: v.optionalText('Tagline', 120),
      contactEmail: v.email.optional(),
      contactPhone: v.phone.optional(),
      address: v.text('Address', 5, 200).optional(),
      openingHours: v.text('Opening hours', 3, 200).optional(),
      maxAdvanceBookingDays: v.int('Booking window (days)', 1, 365).optional(),
      minLeadTimeMinutes: v.int('Minimum notice (minutes)', 0, 2880).optional(),
      allowPatientRegistration: v.boolean.optional(),
    }),
    handler: async (changes, { auth }) => {
      const provided = Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined));
      if (Object.keys(provided).length === 0) throw errors.validation('Provide at least one setting to update.');
      const settings = await settingsRepository.update(provided);
      await logActivity(auth, 'SETTINGS_UPDATED', `Platform settings changed: ${Object.keys(provided).join(', ')}`);
      return { message: 'Settings saved', settings };
    },
  }),
};
