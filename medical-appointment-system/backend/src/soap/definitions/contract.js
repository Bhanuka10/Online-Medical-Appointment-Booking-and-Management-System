/**
 * SOAP contract — the single source of truth for the service.
 *
 * Everything that describes the wire format lives here:
 *   - the XML namespace, service, port and binding names
 *   - XSD simple types (enumerations and patterns)
 *   - XSD complex types (Doctor, Appointment, ...)
 *   - every SOAP operation with its request and response elements
 *
 * The WSDL (backend/wsdl/medicalAppointmentService.wsdl) is GENERATED from this
 * file by `npm run wsdl`, and the request decoder / response encoder
 * (codec.js) reads the same definitions, so the WSDL and the running service
 * can never drift apart.
 *
 * Field notation:
 *   'string'        required element
 *   'string?'       optional element (minOccurs="0")
 *   'DoctorList'    a wrapper element containing repeated <doctor> items
 */

export const NAMESPACE = 'http://medicalappointment.example.com/soap';
export const NS_PREFIX = 'med';
export const SERVICE_NAME = 'MedicalAppointmentService';
export const PORT_NAME = 'MedicalAppointmentPort';
export const PORT_TYPE_NAME = 'MedicalAppointmentPortType';
export const BINDING_NAME = 'MedicalAppointmentSoapBinding';
export const SOAP_PATH = '/soap/medicalAppointmentService';

export const APPOINTMENT_STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'];
export const USER_ROLES = ['patient', 'doctor', 'admin'];
export const ACCOUNT_STATUSES = ['ACTIVE', 'INACTIVE'];
export const DAYS_OF_WEEK = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
export const GENDERS = ['MALE', 'FEMALE', 'OTHER'];
export const SPECIALIZATION_ACTIONS = ['ADD', 'UPDATE', 'DELETE'];
export const SLOT_STATUSES = ['AVAILABLE', 'BOOKED', 'PAST'];

/* ------------------------------------------------------------------ */
/* XSD simple types                                                    */
/* ------------------------------------------------------------------ */

export const simpleTypes = {
  DateString: {
    doc: 'Calendar date in the hospital timezone (Asia/Colombo), formatted YYYY-MM-DD.',
    pattern: '\\d{4}-\\d{2}-\\d{2}',
  },
  TimeString: {
    doc: 'Wall-clock time in the hospital timezone (Asia/Colombo), 24-hour HH:mm.',
    pattern: '([01]\\d|2[0-3]):[0-5]\\d',
  },
  AppointmentStatus: { doc: 'Lifecycle state of an appointment.', enum: APPOINTMENT_STATUSES },
  UserRole: { doc: 'Role assigned to a user by the server.', enum: USER_ROLES },
  AccountStatus: { doc: 'Whether an account may sign in and be booked.', enum: ACCOUNT_STATUSES },
  DayOfWeek: { doc: 'Three-letter day of week.', enum: DAYS_OF_WEEK },
  Gender: { doc: 'Patient gender.', enum: GENDERS },
  SpecializationAction: { doc: 'Action performed by ManageSpecializations.', enum: SPECIALIZATION_ACTIONS },
  SlotStatus: { doc: 'Why a slot is or is not bookable.', enum: SLOT_STATUSES },
};

/* ------------------------------------------------------------------ */
/* XSD complex types                                                   */
/* ------------------------------------------------------------------ */

export const complexTypes = {
  User: {
    uid: 'string',
    fullName: 'string',
    email: 'string',
    phone: 'string?',
    role: 'UserRole',
    profileImage: 'string?',
    accountStatus: 'AccountStatus',
    patientId: 'string?',
    doctorId: 'string?',
    createdAt: 'dateTime?',
    updatedAt: 'dateTime?',
  },
  Specialization: {
    specializationId: 'string',
    name: 'string',
    description: 'string?',
    icon: 'string?',
    doctorCount: 'int?',
    createdAt: 'dateTime?',
  },
  WorkingHours: {
    startTime: 'TimeString',
    endTime: 'TimeString',
  },
  Doctor: {
    doctorId: 'string',
    uid: 'string?',
    fullName: 'string',
    email: 'string?',
    phone: 'string?',
    specializationId: 'string',
    specializationName: 'string?',
    qualifications: 'string',
    experience: 'int',
    biography: 'string?',
    consultationFee: 'decimal',
    profileImage: 'string?',
    workingDays: 'DayList?',
    workingHours: 'WorkingHours?',
    appointmentDuration: 'int?',
    accountStatus: 'AccountStatus',
    createdAt: 'dateTime?',
    updatedAt: 'dateTime?',
  },
  Patient: {
    patientId: 'string',
    uid: 'string?',
    fullName: 'string',
    email: 'string?',
    phone: 'string?',
    dateOfBirth: 'DateString?',
    gender: 'Gender?',
    address: 'string?',
    accountStatus: 'AccountStatus?',
    totalAppointments: 'int?',
    lastAppointmentDate: 'DateString?',
    createdAt: 'dateTime?',
    updatedAt: 'dateTime?',
  },
  Break: {
    startTime: 'TimeString',
    endTime: 'TimeString',
    label: 'string?',
  },
  BlockedDate: {
    date: 'DateString',
    reason: 'string?',
  },
  Availability: {
    availabilityId: 'string',
    doctorId: 'string',
    workingDays: 'DayList',
    startTime: 'TimeString',
    endTime: 'TimeString',
    appointmentDuration: 'int',
    breaks: 'BreakList',
    blockedDates: 'BlockedDateList',
    updatedAt: 'dateTime?',
  },
  Slot: {
    startTime: 'TimeString',
    endTime: 'TimeString',
    available: 'boolean',
    status: 'SlotStatus',
  },
  Appointment: {
    appointmentId: 'string',
    patientId: 'string',
    patientName: 'string?',
    patientEmail: 'string?',
    patientPhone: 'string?',
    doctorId: 'string',
    doctorName: 'string?',
    specializationName: 'string?',
    appointmentDate: 'DateString',
    startTime: 'TimeString',
    endTime: 'TimeString',
    startAtUtc: 'dateTime?',
    endAtUtc: 'dateTime?',
    reason: 'string?',
    status: 'AppointmentStatus',
    statusReason: 'string?',
    doctorNotes: 'string?',
    createdAt: 'dateTime?',
    updatedAt: 'dateTime?',
  },
  Notification: {
    notificationId: 'string',
    userId: 'string',
    title: 'string',
    message: 'string',
    type: 'string',
    isRead: 'boolean',
    createdAt: 'dateTime',
  },
  ActivityLog: {
    logId: 'string',
    userId: 'string?',
    userName: 'string?',
    userRole: 'string?',
    action: 'string',
    description: 'string',
    timestamp: 'dateTime',
  },
  PlatformSettings: {
    hospitalName: 'string',
    tagline: 'string?',
    contactEmail: 'string',
    contactPhone: 'string',
    address: 'string',
    openingHours: 'string',
    timezone: 'string',
    maxAdvanceBookingDays: 'int',
    minLeadTimeMinutes: 'int',
    allowPatientRegistration: 'boolean',
    updatedAt: 'dateTime?',
  },
  LabelCount: {
    label: 'string',
    count: 'int',
  },
  DashboardStatistics: {
    totalPatients: 'int',
    totalDoctors: 'int',
    activeDoctors: 'int',
    totalSpecializations: 'int',
    totalAppointments: 'int',
    todayAppointments: 'int',
    pendingAppointments: 'int',
    confirmedAppointments: 'int',
    completedAppointments: 'int',
    cancelledAppointments: 'int',
    rejectedAppointments: 'int',
    noShowAppointments: 'int',
  },
  DoctorStatistics: {
    todayAppointments: 'int',
    pendingRequests: 'int',
    upcomingAppointments: 'int',
    completedAppointments: 'int',
    cancelledAppointments: 'int',
    noShowAppointments: 'int',
    totalAppointments: 'int',
    totalPatients: 'int',
    weeklyAppointments: 'LabelCountList',
    statusBreakdown: 'LabelCountList',
  },
  PublicStatistics: {
    totalDoctors: 'int',
    totalPatients: 'int',
    totalAppointments: 'int',
    totalSpecializations: 'int',
  },
  FieldError: {
    field: 'string',
    message: 'string',
  },
  /** Carried inside <detail> of every SOAP Fault raised by the service. */
  ServiceFault: {
    code: 'string',
    message: 'string',
    fieldErrors: 'FieldErrorList?',
  },
};

/* ------------------------------------------------------------------ */
/* List (wrapper) types: <doctors><doctor>…</doctor><doctor>…</doctor></doctors> */
/* ------------------------------------------------------------------ */

export const listTypes = {
  DoctorList: { item: 'doctor', type: 'Doctor' },
  PatientList: { item: 'patient', type: 'Patient' },
  SpecializationList: { item: 'specialization', type: 'Specialization' },
  AppointmentList: { item: 'appointment', type: 'Appointment' },
  SlotList: { item: 'slot', type: 'Slot' },
  DayList: { item: 'day', type: 'DayOfWeek' },
  BreakList: { item: 'break', type: 'Break' },
  BlockedDateList: { item: 'blockedDate', type: 'BlockedDate' },
  NotificationList: { item: 'notification', type: 'Notification' },
  ActivityLogList: { item: 'log', type: 'ActivityLog' },
  LabelCountList: { item: 'entry', type: 'LabelCount' },
  FieldErrorList: { item: 'fieldError', type: 'FieldError' },
};

/* ------------------------------------------------------------------ */
/* Operations                                                          */
/* ------------------------------------------------------------------ */
/**
 * access:
 *   'public'        no token needed
 *   'authenticated' any signed-in user with an active profile
 *   'registration'  a valid Firebase ID token whose profile does not exist yet
 *   ['admin', ...]  one of the listed roles
 *
 * Every response additionally starts with <success> and <message>.
 */

export const operations = {
  /* ----------------------- AuthenticationService ----------------------- */
  ValidateUser: {
    service: 'AuthenticationService',
    access: 'authenticated',
    doc: 'Verifies the Firebase ID token sent in the HTTP Authorization header and returns the server-side identity and role. Used for role-based redirection after sign-in.',
    input: { recordLogin: 'boolean?' },
    output: { user: 'User' },
  },
  RegisterPatient: {
    service: 'AuthenticationService',
    access: 'registration',
    doc: 'Creates the patient profile for a freshly created Firebase Authentication account. The role is always set to "patient" by the server.',
    input: {
      fullName: 'string',
      phone: 'string',
      dateOfBirth: 'DateString',
      gender: 'Gender',
      address: 'string',
    },
    output: { user: 'User', patient: 'Patient' },
  },
  GetUserProfile: {
    service: 'AuthenticationService',
    access: 'authenticated',
    doc: 'Returns the profile of the signed-in user together with the linked patient or doctor record.',
    input: {},
    output: { user: 'User', patient: 'Patient?', doctor: 'Doctor?' },
  },
  UpdateUserProfile: {
    service: 'AuthenticationService',
    access: 'authenticated',
    doc: 'Updates the basic account details (name, phone, profile image) of the signed-in user.',
    input: { fullName: 'string?', phone: 'string?', profileImage: 'string?' },
    output: { user: 'User' },
  },

  /* ----------------------------- DoctorService ------------------------- */
  GetAllDoctors: {
    service: 'DoctorService',
    access: 'public',
    doc: 'Lists every active doctor.',
    input: {},
    output: { total: 'int', doctors: 'DoctorList' },
  },
  GetDoctorById: {
    service: 'DoctorService',
    access: 'public',
    doc: 'Returns one doctor with the weekly availability. Inactive doctors are only visible to administrators and to the doctor themself.',
    input: { doctorId: 'string' },
    output: { doctor: 'Doctor', availability: 'Availability?' },
  },
  SearchDoctors: {
    service: 'DoctorService',
    access: 'public',
    doc: 'Searches active doctors by name, qualification or specialization name, optionally restricted to one specialization.',
    input: { query: 'string?', specializationId: 'string?' },
    output: { total: 'int', doctors: 'DoctorList' },
  },
  GetDoctorsBySpecialization: {
    service: 'DoctorService',
    access: 'public',
    doc: 'Lists the active doctors of one specialization.',
    input: { specializationId: 'string' },
    output: { total: 'int', doctors: 'DoctorList' },
  },
  GetDoctorAvailability: {
    service: 'DoctorService',
    access: 'public',
    doc: 'Returns the working days, working hours, slot duration, breaks and blocked dates of a doctor.',
    input: { doctorId: 'string' },
    output: { availability: 'Availability' },
  },
  AddDoctor: {
    service: 'DoctorService',
    access: ['admin'],
    doc: 'Creates a doctor account (Firebase Authentication user, role and profile). No password travels over SOAP: the response contains a one-time link the doctor uses to choose a password.',
    input: {
      fullName: 'string',
      email: 'string',
      phone: 'string',
      specializationId: 'string',
      qualifications: 'string',
      experience: 'int',
      biography: 'string?',
      consultationFee: 'decimal',
      profileImage: 'string?',
    },
    output: { doctor: 'Doctor', passwordSetupLink: 'string?' },
  },
  UpdateDoctor: {
    service: 'DoctorService',
    access: ['admin', 'doctor'],
    doc: 'Updates a doctor profile. Administrators may change every field; a doctor may only change their own phone, biography, qualifications and profile image.',
    input: {
      doctorId: 'string',
      fullName: 'string?',
      phone: 'string?',
      specializationId: 'string?',
      qualifications: 'string?',
      experience: 'int?',
      biography: 'string?',
      consultationFee: 'decimal?',
      profileImage: 'string?',
      accountStatus: 'AccountStatus?',
    },
    output: { doctor: 'Doctor' },
  },
  DeactivateDoctor: {
    service: 'DoctorService',
    access: ['admin'],
    doc: 'Deactivates a doctor: the account can no longer sign in, the doctor disappears from the public directory and all upcoming appointments are cancelled with a notification to each patient.',
    input: { doctorId: 'string', reason: 'string?' },
    output: { doctor: 'Doctor', cancelledAppointments: 'int' },
  },

  /* ----------------------------- PatientService ------------------------ */
  GetPatientById: {
    service: 'PatientService',
    access: ['patient', 'doctor', 'admin'],
    doc: 'Returns a patient record. Patients can read only their own record; doctors only patients who have an appointment with them.',
    input: { patientId: 'string' },
    output: { patient: 'Patient' },
  },
  UpdatePatient: {
    service: 'PatientService',
    access: ['patient', 'admin'],
    doc: 'Updates a patient record. Only administrators may change accountStatus.',
    input: {
      patientId: 'string',
      fullName: 'string?',
      phone: 'string?',
      dateOfBirth: 'DateString?',
      gender: 'Gender?',
      address: 'string?',
      accountStatus: 'AccountStatus?',
    },
    output: { patient: 'Patient' },
  },
  GetPatientAppointments: {
    service: 'PatientService',
    access: ['patient', 'admin'],
    doc: 'Upcoming appointments (PENDING or CONFIRMED and not yet finished) of a patient. patientId defaults to the caller.',
    input: { patientId: 'string?' },
    output: { total: 'int', appointments: 'AppointmentList' },
  },
  GetPatientAppointmentHistory: {
    service: 'PatientService',
    access: ['patient', 'admin'],
    doc: 'Past and closed appointments (completed, cancelled, rejected, no-show or already elapsed) of a patient. patientId defaults to the caller.',
    input: { patientId: 'string?' },
    output: { total: 'int', appointments: 'AppointmentList' },
  },

  /* --------------------------- AppointmentService ---------------------- */
  BookAppointment: {
    service: 'AppointmentService',
    access: ['patient'],
    doc: 'Books a slot for the signed-in patient. The slot is validated against the doctor availability and reserved inside a Firestore transaction, so two patients can never obtain the same slot.',
    input: {
      doctorId: 'string',
      appointmentDate: 'DateString',
      appointmentTime: 'TimeString',
      reason: 'string',
    },
    output: { appointmentId: 'string', status: 'AppointmentStatus', appointment: 'Appointment' },
  },
  GetAppointmentById: {
    service: 'AppointmentService',
    access: ['patient', 'doctor', 'admin'],
    doc: 'Returns one appointment. Patients and doctors can only read appointments they take part in.',
    input: { appointmentId: 'string' },
    output: { appointment: 'Appointment' },
  },
  GetAllAppointments: {
    service: 'AppointmentService',
    access: ['admin'],
    doc: 'Lists all appointments with optional filters.',
    input: {
      status: 'AppointmentStatus?',
      doctorId: 'string?',
      patientId: 'string?',
      dateFrom: 'DateString?',
      dateTo: 'DateString?',
      query: 'string?',
    },
    output: { total: 'int', appointments: 'AppointmentList' },
  },
  GetAppointmentsByPatient: {
    service: 'AppointmentService',
    access: ['patient', 'admin'],
    doc: 'Lists every appointment of a patient, optionally filtered by status.',
    input: { patientId: 'string', status: 'AppointmentStatus?' },
    output: { total: 'int', appointments: 'AppointmentList' },
  },
  GetAppointmentsByDoctor: {
    service: 'AppointmentService',
    access: ['doctor', 'admin'],
    doc: 'Lists the appointments of a doctor, optionally filtered by status and date range. doctorId defaults to the calling doctor.',
    input: {
      doctorId: 'string?',
      status: 'AppointmentStatus?',
      dateFrom: 'DateString?',
      dateTo: 'DateString?',
    },
    output: { total: 'int', appointments: 'AppointmentList' },
  },
  UpdateAppointment: {
    service: 'AppointmentService',
    access: ['patient', 'doctor', 'admin'],
    doc: 'Updates an open appointment. Patients and administrators may change the reason or move it to another free slot (which returns it to PENDING); the doctor may record notes.',
    input: {
      appointmentId: 'string',
      appointmentDate: 'DateString?',
      appointmentTime: 'TimeString?',
      reason: 'string?',
      doctorNotes: 'string?',
    },
    output: { appointment: 'Appointment' },
  },
  CancelAppointment: {
    service: 'AppointmentService',
    access: ['patient', 'doctor', 'admin'],
    doc: 'Cancels a PENDING or CONFIRMED appointment and frees the slot.',
    input: { appointmentId: 'string', reason: 'string?' },
    output: { appointmentId: 'string', status: 'AppointmentStatus', appointment: 'Appointment' },
  },
  ConfirmAppointment: {
    service: 'AppointmentService',
    access: ['doctor', 'admin'],
    doc: 'Accepts a PENDING appointment request.',
    input: { appointmentId: 'string' },
    output: { appointmentId: 'string', status: 'AppointmentStatus', appointment: 'Appointment' },
  },
  RejectAppointment: {
    service: 'AppointmentService',
    access: ['doctor', 'admin'],
    doc: 'Rejects a PENDING appointment request with a reason and frees the slot.',
    input: { appointmentId: 'string', reason: 'string' },
    output: { appointmentId: 'string', status: 'AppointmentStatus', appointment: 'Appointment' },
  },
  CompleteAppointment: {
    service: 'AppointmentService',
    access: ['doctor', 'admin'],
    doc: 'Marks a CONFIRMED appointment whose start time has passed as COMPLETED.',
    input: { appointmentId: 'string', doctorNotes: 'string?' },
    output: { appointmentId: 'string', status: 'AppointmentStatus', appointment: 'Appointment' },
  },
  MarkAppointmentNoShow: {
    service: 'AppointmentService',
    access: ['doctor', 'admin'],
    doc: 'Marks a CONFIRMED appointment whose start time has passed as NO_SHOW (the patient did not attend).',
    input: { appointmentId: 'string' },
    output: { appointmentId: 'string', status: 'AppointmentStatus', appointment: 'Appointment' },
  },

  /* --------------------------- AvailabilityService --------------------- */
  GetAvailableSlots: {
    service: 'AvailabilityService',
    access: 'public',
    doc: 'Generates the slots of a doctor for one date and flags each as AVAILABLE, BOOKED or PAST.',
    input: { doctorId: 'string', date: 'DateString' },
    output: {
      doctorId: 'string',
      date: 'DateString',
      working: 'boolean',
      note: 'string?',
      appointmentDuration: 'int',
      availableCount: 'int',
      slots: 'SlotList',
    },
  },
  SetDoctorAvailability: {
    service: 'AvailabilityService',
    access: ['doctor', 'admin'],
    doc: 'Replaces the weekly schedule of a doctor (working days, hours, slot duration and breaks). Blocked dates are kept.',
    input: {
      doctorId: 'string?',
      workingDays: 'DayList',
      startTime: 'TimeString',
      endTime: 'TimeString',
      appointmentDuration: 'int',
      breaks: 'BreakList?',
    },
    output: { availability: 'Availability' },
  },
  UpdateDoctorAvailability: {
    service: 'AvailabilityService',
    access: ['doctor', 'admin'],
    doc: 'Partially updates the weekly schedule of a doctor; omitted elements keep their current value.',
    input: {
      doctorId: 'string?',
      workingDays: 'DayList?',
      startTime: 'TimeString?',
      endTime: 'TimeString?',
      appointmentDuration: 'int?',
      breaks: 'BreakList?',
    },
    output: { availability: 'Availability' },
  },
  BlockDoctorDate: {
    service: 'AvailabilityService',
    access: ['doctor', 'admin'],
    doc: 'Marks a date as unavailable. Refused while the doctor still has open appointments on that date.',
    input: { doctorId: 'string?', date: 'DateString', reason: 'string?' },
    output: { availability: 'Availability' },
  },
  RemoveBlockedDate: {
    service: 'AvailabilityService',
    access: ['doctor', 'admin'],
    doc: 'Makes a previously blocked date bookable again.',
    input: { doctorId: 'string?', date: 'DateString' },
    output: { availability: 'Availability' },
  },

  /* ------------------------------ AdminService ------------------------- */
  GetDashboardStatistics: {
    service: 'AdminService',
    access: ['admin'],
    doc: 'Headline counters for the administrator dashboard plus the latest registrations and appointments.',
    input: {},
    output: {
      statistics: 'DashboardStatistics',
      recentPatients: 'PatientList',
      recentAppointments: 'AppointmentList',
    },
  },
  GetAllPatients: {
    service: 'AdminService',
    access: ['admin'],
    doc: 'Lists patients with optional text search and status filter.',
    input: { query: 'string?', accountStatus: 'AccountStatus?' },
    output: { total: 'int', patients: 'PatientList' },
  },
  AdminGetAllDoctors: {
    service: 'AdminService',
    access: ['admin'],
    doc: 'AdminService.GetAllDoctors — lists doctors including inactive ones and private contact details. (Named AdminGetAllDoctors on the wire because operation names must be unique within a WSDL port type.)',
    input: { query: 'string?', specializationId: 'string?', accountStatus: 'AccountStatus?' },
    output: { total: 'int', doctors: 'DoctorList' },
  },
  ManageSpecializations: {
    service: 'AdminService',
    access: ['admin'],
    doc: 'Adds, updates or deletes a specialization. A specialization referenced by an active doctor cannot be deleted.',
    input: {
      action: 'SpecializationAction',
      specializationId: 'string?',
      name: 'string?',
      description: 'string?',
      icon: 'string?',
    },
    output: { specialization: 'Specialization?', specializations: 'SpecializationList' },
  },
  GetSystemActivityLogs: {
    service: 'AdminService',
    access: ['admin'],
    doc: 'Returns the most recent audit log entries, newest first.',
    input: { limit: 'int?', action: 'string?', query: 'string?' },
    output: { total: 'int', logs: 'ActivityLogList' },
  },
  GetAppointmentAnalytics: {
    service: 'AdminService',
    access: ['admin'],
    doc: 'Aggregated appointment analytics for reports: bookings per month, per status, per specialization, per doctor and per weekday.',
    input: { dateFrom: 'DateString?', dateTo: 'DateString?' },
    output: {
      totalAppointments: 'int',
      completionRate: 'decimal',
      cancellationRate: 'decimal',
      noShowRate: 'decimal',
      monthlyBookings: 'LabelCountList',
      statusBreakdown: 'LabelCountList',
      bySpecialization: 'LabelCountList',
      byDoctor: 'LabelCountList',
      byWeekday: 'LabelCountList',
    },
  },
  GetPlatformSettings: {
    service: 'AdminService',
    access: 'public',
    doc: 'Public platform settings: hospital contact details, timezone and booking rules.',
    input: {},
    output: { settings: 'PlatformSettings' },
  },
  UpdatePlatformSettings: {
    service: 'AdminService',
    access: ['admin'],
    doc: 'Updates the platform settings.',
    input: {
      hospitalName: 'string?',
      tagline: 'string?',
      contactEmail: 'string?',
      contactPhone: 'string?',
      address: 'string?',
      openingHours: 'string?',
      maxAdvanceBookingDays: 'int?',
      minLeadTimeMinutes: 'int?',
      allowPatientRegistration: 'boolean?',
    },
    output: { settings: 'PlatformSettings' },
  },

  /* ----------------------------- SupportService ------------------------ */
  GetSpecializations: {
    service: 'SupportService',
    access: 'public',
    doc: 'Lists the medical specializations with the number of active doctors in each.',
    input: {},
    output: { total: 'int', specializations: 'SpecializationList' },
  },
  GetPublicStatistics: {
    service: 'SupportService',
    access: 'public',
    doc: 'Anonymous headline numbers shown on the public website.',
    input: {},
    output: { statistics: 'PublicStatistics' },
  },
  GetNotifications: {
    service: 'SupportService',
    access: 'authenticated',
    doc: 'Notifications of the signed-in user, newest first.',
    input: { unreadOnly: 'boolean?' },
    output: { total: 'int', unreadCount: 'int', notifications: 'NotificationList' },
  },
  MarkNotificationRead: {
    service: 'SupportService',
    access: 'authenticated',
    doc: 'Marks one notification (notificationId) or all notifications (all=true) of the signed-in user as read.',
    input: { notificationId: 'string?', all: 'boolean?' },
    output: { unreadCount: 'int' },
  },
  GetDoctorPatients: {
    service: 'SupportService',
    access: ['doctor'],
    doc: 'Patients who have (or had) at least one appointment with the calling doctor.',
    input: {},
    output: { total: 'int', patients: 'PatientList' },
  },
  GetDoctorStatistics: {
    service: 'SupportService',
    access: ['doctor', 'admin'],
    doc: 'Appointment counters and the weekly workload of a doctor. doctorId defaults to the calling doctor.',
    input: { doctorId: 'string?' },
    output: { statistics: 'DoctorStatistics' },
  },
  SubmitContactMessage: {
    service: 'SupportService',
    access: 'public',
    doc: 'Stores a message sent through the public contact form.',
    input: { fullName: 'string', email: 'string', subject: 'string', message: 'string' },
    output: { reference: 'string' },
  },
};

/* ------------------------------------------------------------------ */
/* Helpers shared by the WSDL builder and the codec                    */
/* ------------------------------------------------------------------ */

const PRIMITIVES = new Set(['string', 'int', 'decimal', 'boolean', 'dateTime']);

/** Parses 'Type?' into a descriptor understood by the builder and the codec. */
export function parseField(name, spec) {
  const optional = spec.endsWith('?');
  const type = optional ? spec.slice(0, -1) : spec;
  let kind;
  if (PRIMITIVES.has(type)) kind = 'primitive';
  else if (simpleTypes[type]) kind = 'simple';
  else if (listTypes[type]) kind = 'list';
  else if (complexTypes[type]) kind = 'complex';
  else throw new Error(`Contract error: unknown type "${type}" for field "${name}"`);
  return { name, type, optional, kind };
}

export function fieldsOf(definition) {
  return Object.entries(definition).map(([name, spec]) => parseField(name, spec));
}

/** Response elements always start with success + message. */
export function outputDefinition(operationName) {
  return { success: 'boolean', message: 'string', ...operations[operationName].output };
}

export function soapActionFor(operationName) {
  return `${NAMESPACE}/${operationName}`;
}

export const operationNames = Object.keys(operations);
