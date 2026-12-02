/**
 * Presenters turn stored documents into the objects described by the SOAP
 * contract, and decide which fields a given caller is allowed to see.
 */
import { doctorRepository } from '../repositories/doctorRepository.js';
import { patientRepository } from '../repositories/patientRepository.js';
import { specializationRepository } from '../repositories/specializationRepository.js';

export function presentUser(user) {
  return {
    uid: user.uid,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    profileImage: user.profileImage,
    accountStatus: user.accountStatus,
    patientId: user.patientId,
    doctorId: user.doctorId,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * includePrivate: uid, email and phone are only returned to administrators
 * and to the doctor themself - the public directory never exposes them.
 */
export function presentDoctor(doctor, specializations, { includePrivate = false } = {}) {
  return {
    doctorId: doctor.doctorId,
    uid: includePrivate ? doctor.uid : undefined,
    fullName: doctor.fullName,
    email: includePrivate ? doctor.email : undefined,
    phone: includePrivate ? doctor.phone : undefined,
    specializationId: doctor.specializationId,
    specializationName: specializations.get(doctor.specializationId)?.name,
    qualifications: doctor.qualifications,
    experience: doctor.experience,
    biography: doctor.biography,
    consultationFee: doctor.consultationFee,
    profileImage: doctor.profileImage,
    workingDays: doctor.workingDays || [],
    workingHours: doctor.workingHours,
    appointmentDuration: doctor.appointmentDuration,
    accountStatus: doctor.accountStatus,
    createdAt: doctor.createdAt,
    updatedAt: doctor.updatedAt,
  };
}

export async function presentDoctors(doctors, options) {
  const specializations = await specializationRepository.asMap();
  return doctors
    .map((doctor) => presentDoctor(doctor, specializations, options))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export function presentPatient(patient, extra = {}) {
  return {
    patientId: patient.patientId,
    uid: patient.uid,
    fullName: patient.fullName,
    email: patient.email,
    phone: patient.phone,
    dateOfBirth: patient.dateOfBirth,
    gender: patient.gender,
    address: patient.address,
    accountStatus: patient.accountStatus,
    createdAt: patient.createdAt,
    updatedAt: patient.updatedAt,
    ...extra,
  };
}

export function presentAvailability(availability) {
  return {
    availabilityId: availability.availabilityId,
    doctorId: availability.doctorId,
    workingDays: availability.workingDays,
    startTime: availability.startTime,
    endTime: availability.endTime,
    appointmentDuration: availability.appointmentDuration,
    breaks: availability.breaks || [],
    blockedDates: [...(availability.blockedDates || [])].sort((a, b) => a.date.localeCompare(b.date)),
    updatedAt: availability.updatedAt,
  };
}

/**
 * Joins doctor, specialization and patient names onto appointments.
 * Patient contact details are only included for doctors and administrators.
 * Doctor notes are internal: patients never receive them.
 */
export async function presentAppointments(appointments, viewerRole) {
  if (appointments.length === 0) return [];
  const [doctors, patients, specializations] = await Promise.all([
    doctorRepository.getMany(appointments.map((item) => item.doctorId)),
    patientRepository.getMany(appointments.map((item) => item.patientId)),
    specializationRepository.asMap(),
  ]);
  const staffView = viewerRole === 'doctor' || viewerRole === 'admin';

  return appointments.map((appointment) => {
    const doctor = doctors.get(appointment.doctorId);
    const patient = patients.get(appointment.patientId);
    return {
      appointmentId: appointment.appointmentId,
      patientId: appointment.patientId,
      patientName: patient?.fullName,
      patientEmail: staffView ? patient?.email : undefined,
      patientPhone: staffView ? patient?.phone : undefined,
      doctorId: appointment.doctorId,
      doctorName: doctor?.fullName,
      specializationName: doctor ? specializations.get(doctor.specializationId)?.name : undefined,
      appointmentDate: appointment.appointmentDate,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      startAtUtc: appointment.startAtUtc,
      endAtUtc: appointment.endAtUtc,
      reason: appointment.reason,
      status: appointment.status,
      statusReason: appointment.statusReason,
      doctorNotes: staffView ? appointment.doctorNotes : undefined,
      createdAt: appointment.createdAt,
      updatedAt: appointment.updatedAt,
    };
  });
}

export async function presentAppointment(appointment, viewerRole) {
  const [presented] = await presentAppointments([appointment], viewerRole);
  return presented;
}

/** Soonest first. */
export const byStartAscending = (a, b) => a.startAtUtc.localeCompare(b.startAtUtc);
/** Latest first. */
export const byStartDescending = (a, b) => b.startAtUtc.localeCompare(a.startAtUtc);
