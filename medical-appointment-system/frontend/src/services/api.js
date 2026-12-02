/**
 * Typed-by-convention wrappers around the SOAP operations.
 *
 * Each function maps one-to-one to an operation in the WSDL and resolves with
 * the parsed response element (for example { success, message, total,
 * doctors: [...] }). Failures reject with a SoapFault (see soapClient.js).
 *
 * Pages import from here and never build XML themselves.
 */
import { callSoap } from './soapClient';

/** Drops empty filter values so that unset filters are simply not sent. */
const compact = (filters = {}) =>
  Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '' && value !== null && value !== undefined));

/* ----------------------------- AuthenticationService ----------------------------- */
export const authApi = {
  validateUser: (recordLogin = false) => callSoap('ValidateUser', { recordLogin }),
  registerPatient: (profile) => callSoap('RegisterPatient', profile),
  getProfile: () => callSoap('GetUserProfile'),
  updateProfile: (changes) => callSoap('UpdateUserProfile', changes),
};

/* --------------------------------- DoctorService --------------------------------- */
export const doctorApi = {
  list: () => callSoap('GetAllDoctors'),
  get: (doctorId) => callSoap('GetDoctorById', { doctorId }),
  search: ({ query, specializationId } = {}) =>
    callSoap('SearchDoctors', { query: query || undefined, specializationId: specializationId || undefined }),
  bySpecialization: (specializationId) => callSoap('GetDoctorsBySpecialization', { specializationId }),
  availability: (doctorId) => callSoap('GetDoctorAvailability', { doctorId }),
  add: (doctor) => callSoap('AddDoctor', doctor),
  update: (doctorId, changes) => callSoap('UpdateDoctor', { doctorId, ...changes }),
  deactivate: (doctorId, reason) => callSoap('DeactivateDoctor', { doctorId, reason: reason || undefined }),
};

/* --------------------------------- PatientService -------------------------------- */
export const patientApi = {
  get: (patientId) => callSoap('GetPatientById', { patientId }),
  update: (patientId, changes) => callSoap('UpdatePatient', { patientId, ...changes }),
  upcomingAppointments: (patientId) => callSoap('GetPatientAppointments', { patientId }),
  appointmentHistory: (patientId) => callSoap('GetPatientAppointmentHistory', { patientId }),
};

/* ------------------------------- AppointmentService ------------------------------ */
export const appointmentApi = {
  book: ({ doctorId, appointmentDate, appointmentTime, reason }) =>
    callSoap('BookAppointment', { doctorId, appointmentDate, appointmentTime, reason }),
  get: (appointmentId) => callSoap('GetAppointmentById', { appointmentId }),
  listAll: (filters = {}) => callSoap('GetAllAppointments', compact(filters)),
  byPatient: (patientId, status) => callSoap('GetAppointmentsByPatient', { patientId, status: status || undefined }),
  byDoctor: (filters = {}) => callSoap('GetAppointmentsByDoctor', compact(filters)),
  update: (appointmentId, changes) => callSoap('UpdateAppointment', { appointmentId, ...changes }),
  cancel: (appointmentId, reason) => callSoap('CancelAppointment', { appointmentId, reason: reason || undefined }),
  confirm: (appointmentId) => callSoap('ConfirmAppointment', { appointmentId }),
  reject: (appointmentId, reason) => callSoap('RejectAppointment', { appointmentId, reason }),
  complete: (appointmentId, doctorNotes) =>
    callSoap('CompleteAppointment', { appointmentId, doctorNotes: doctorNotes || undefined }),
  markNoShow: (appointmentId) => callSoap('MarkAppointmentNoShow', { appointmentId }),
};

/* ------------------------------- AvailabilityService ----------------------------- */
export const availabilityApi = {
  slots: (doctorId, date) => callSoap('GetAvailableSlots', { doctorId, date }),
  set: (schedule) => callSoap('SetDoctorAvailability', schedule),
  update: (changes) => callSoap('UpdateDoctorAvailability', changes),
  blockDate: ({ doctorId, date, reason }) => callSoap('BlockDoctorDate', { doctorId, date, reason: reason || undefined }),
  unblockDate: ({ doctorId, date }) => callSoap('RemoveBlockedDate', { doctorId, date }),
};

/* ----------------------------------- AdminService -------------------------------- */
export const adminApi = {
  dashboard: () => callSoap('GetDashboardStatistics'),
  patients: (filters = {}) => callSoap('GetAllPatients', compact(filters)),
  doctors: (filters = {}) => callSoap('AdminGetAllDoctors', compact(filters)),
  addSpecialization: (data) => callSoap('ManageSpecializations', { action: 'ADD', ...data }),
  updateSpecialization: (specializationId, data) =>
    callSoap('ManageSpecializations', { action: 'UPDATE', specializationId, ...data }),
  deleteSpecialization: (specializationId) => callSoap('ManageSpecializations', { action: 'DELETE', specializationId }),
  activityLogs: (filters = {}) => callSoap('GetSystemActivityLogs', compact(filters)),
  analytics: (range = {}) => callSoap('GetAppointmentAnalytics', compact(range)),
  settings: () => callSoap('GetPlatformSettings'),
  updateSettings: (changes) => callSoap('UpdatePlatformSettings', changes),
};

/* ---------------------------------- SupportService ------------------------------- */
export const supportApi = {
  specializations: () => callSoap('GetSpecializations'),
  publicStatistics: () => callSoap('GetPublicStatistics'),
  notifications: (unreadOnly = false) => callSoap('GetNotifications', { unreadOnly }),
  markNotificationRead: (notificationId) => callSoap('MarkNotificationRead', { notificationId }),
  markAllNotificationsRead: () => callSoap('MarkNotificationRead', { all: true }),
  doctorPatients: () => callSoap('GetDoctorPatients'),
  doctorStatistics: (doctorId) => callSoap('GetDoctorStatistics', { doctorId }),
  sendContactMessage: (message) => callSoap('SubmitContactMessage', message),
};
