/**
 * Fictional demo data for the seed script. None of these people exist.
 * Email addresses use the reserved example.com domain.
 */

export const ADMIN = {
  fullName: 'System Administrator',
  email: 'admin@medibook.example.com',
  phone: '+94 11 234 5678',
};

export const SPECIALIZATIONS = [
  { name: 'Cardiology', icon: 'heart-pulse', description: 'Diagnosis and treatment of heart and blood vessel conditions.' },
  { name: 'Dermatology', icon: 'scan-face', description: 'Care for skin, hair and nail conditions.' },
  { name: 'Neurology', icon: 'brain', description: 'Disorders of the brain, spinal cord and nervous system.' },
  { name: 'Pediatrics', icon: 'baby', description: 'Medical care for infants, children and adolescents.' },
  { name: 'Orthopedics', icon: 'bone', description: 'Bones, joints, ligaments and sports injuries.' },
  { name: 'General Medicine', icon: 'stethoscope', description: 'Primary care, check-ups and common illnesses.' },
  { name: 'ENT', icon: 'ear', description: 'Ear, nose and throat conditions.' },
  { name: 'Ophthalmology', icon: 'eye', description: 'Eye examinations and treatment of vision problems.' },
];

const weekdays = ['MON', 'TUE', 'WED', 'THU', 'FRI'];

export const DOCTORS = [
  {
    fullName: 'Dr. Anjali Fernando', email: 'anjali.fernando@medibook.example.com', phone: '+94 77 410 2201',
    specialization: 'Cardiology', qualifications: 'MBBS, MD (Cardiology), MRCP (UK)', experience: 14, consultationFee: 3500,
    biography: 'Consultant cardiologist with a special interest in preventive cardiology, hypertension and heart failure management. She believes in clear explanations and shared decisions with every patient.',
    schedule: { workingDays: weekdays, startTime: '09:00', endTime: '17:00', appointmentDuration: 30, breaks: [{ startTime: '12:30', endTime: '13:30', label: 'Lunch break' }] },
  },
  {
    fullName: 'Dr. Ruwan Jayasinghe', email: 'ruwan.jayasinghe@medibook.example.com', phone: '+94 71 532 8842',
    specialization: 'Cardiology', qualifications: 'MBBS, MD (Medicine), FACC', experience: 9, consultationFee: 3000,
    biography: 'Interventional cardiologist experienced in echocardiography, cardiac rehabilitation and long-term follow-up after cardiac procedures.',
    schedule: { workingDays: ['MON', 'WED', 'FRI', 'SAT'], startTime: '08:00', endTime: '14:00', appointmentDuration: 20, breaks: [{ startTime: '10:40', endTime: '11:00', label: 'Tea break' }] },
  },
  {
    fullName: 'Dr. Tharushi Wickramasinghe', email: 'tharushi.wickramasinghe@medibook.example.com', phone: '+94 76 201 4477',
    specialization: 'Dermatology', qualifications: 'MBBS, MD (Dermatology)', experience: 8, consultationFee: 2500,
    biography: 'Dermatologist treating acne, eczema, psoriasis and pigmentation disorders, with additional training in paediatric dermatology.',
    schedule: { workingDays: ['TUE', 'WED', 'THU', 'FRI', 'SAT'], startTime: '10:00', endTime: '18:00', appointmentDuration: 30, breaks: [{ startTime: '13:00', endTime: '14:00', label: 'Lunch break' }] },
  },
  {
    fullName: 'Dr. Kasun Rathnayake', email: 'kasun.rathnayake@medibook.example.com', phone: '+94 77 880 3190',
    specialization: 'Neurology', qualifications: 'MBBS, MD (Neurology), FRCP (Edin)', experience: 16, consultationFee: 4000,
    biography: 'Senior consultant neurologist focusing on headache disorders, epilepsy and stroke prevention. He runs a dedicated clinic for chronic migraine.',
    schedule: { workingDays: ['MON', 'TUE', 'WED', 'THU'], startTime: '09:00', endTime: '16:00', appointmentDuration: 45, breaks: [{ startTime: '12:00', endTime: '13:00', label: 'Lunch break' }] },
  },
  {
    fullName: 'Dr. Dilani Gunawardena', email: 'dilani.gunawardena@medibook.example.com', phone: '+94 70 345 9911',
    specialization: 'Pediatrics', qualifications: 'MBBS, DCH, MD (Paediatrics)', experience: 11, consultationFee: 2200,
    biography: 'Paediatrician caring for children from birth to adolescence: growth and development checks, immunisation and childhood asthma.',
    schedule: { workingDays: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], startTime: '08:30', endTime: '15:30', appointmentDuration: 20, breaks: [{ startTime: '12:10', endTime: '12:50', label: 'Lunch break' }] },
  },
  {
    fullName: 'Dr. Mahesh Bandara', email: 'mahesh.bandara@medibook.example.com', phone: '+94 71 664 2025',
    specialization: 'Orthopedics', qualifications: 'MBBS, MS (Orthopaedics), FRCS', experience: 13, consultationFee: 3200,
    biography: 'Orthopaedic surgeon treating sports injuries, joint pain and fractures, with a conservative, physiotherapy-first approach wherever possible.',
    schedule: { workingDays: ['MON', 'TUE', 'THU', 'FRI'], startTime: '10:00', endTime: '18:00', appointmentDuration: 30, breaks: [{ startTime: '13:30', endTime: '14:30', label: 'Lunch break' }] },
  },
  {
    fullName: 'Dr. Sanduni Herath', email: 'sanduni.herath@medibook.example.com', phone: '+94 76 718 5503',
    specialization: 'General Medicine', qualifications: 'MBBS, DFM', experience: 6, consultationFee: 1500,
    biography: 'Family physician for everyday health concerns, routine check-ups and management of diabetes and high blood pressure.',
    schedule: { workingDays: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], startTime: '08:00', endTime: '16:00', appointmentDuration: 15, breaks: [{ startTime: '12:00', endTime: '13:00', label: 'Lunch break' }] },
  },
  {
    fullName: 'Dr. Chamara Dissanayake', email: 'chamara.dissanayake@medibook.example.com', phone: '+94 77 259 6614',
    specialization: 'General Medicine', qualifications: 'MBBS, MD (Medicine), MRCP (UK)', experience: 20, consultationFee: 2000,
    biography: 'General physician with two decades of experience in internal medicine. Evening clinics for working patients.',
    schedule: { workingDays: weekdays, startTime: '14:00', endTime: '20:00', appointmentDuration: 20, breaks: [{ startTime: '17:00', endTime: '17:20', label: 'Short break' }] },
  },
  {
    fullName: 'Dr. Nadeesha Karunaratne', email: 'nadeesha.karunaratne@medibook.example.com', phone: '+94 70 913 4478',
    specialization: 'ENT', qualifications: 'MBBS, MS (ENT), DOHNS', experience: 10, consultationFee: 2800,
    biography: 'ENT surgeon treating sinus disease, hearing problems and throat conditions in adults and children.',
    schedule: { workingDays: ['TUE', 'WED', 'THU', 'SAT'], startTime: '09:00', endTime: '15:00', appointmentDuration: 30, breaks: [{ startTime: '12:00', endTime: '12:30', label: 'Lunch break' }] },
  },
  {
    fullName: 'Dr. Isuru Samarasekara', email: 'isuru.samarasekara@medibook.example.com', phone: '+94 71 407 7736',
    specialization: 'Ophthalmology', qualifications: 'MBBS, MD (Ophthalmology), FRCOphth', experience: 12, consultationFee: 3000,
    biography: 'Consultant eye surgeon providing comprehensive eye examinations, cataract assessment and diabetic eye screening.',
    schedule: { workingDays: ['MON', 'WED', 'FRI'], startTime: '09:00', endTime: '17:00', appointmentDuration: 30, breaks: [{ startTime: '13:00', endTime: '14:00', label: 'Lunch break' }] },
  },
];

export const PATIENTS = [
  ['Nimal Perera', 'MALE', '1988-03-14', '+94 77 123 4501', '45 Galle Road, Colombo 03'],
  ['Kumari Silva', 'FEMALE', '1992-07-22', '+94 71 123 4502', '12 Temple Lane, Kandy'],
  ['Sunil Wijesinghe', 'MALE', '1975-11-02', '+94 76 123 4503', '8 Lake Drive, Kurunegala'],
  ['Hasini Rajapaksha', 'FEMALE', '1999-01-30', '+94 70 123 4504', '27 Flower Road, Colombo 07'],
  ['Pradeep Kumara', 'MALE', '1983-05-18', '+94 77 123 4505', '60 Main Street, Matara'],
  ['Ishara Madushani', 'FEMALE', '1995-09-09', '+94 71 123 4506', '3 Hill Street, Nuwara Eliya'],
  ['Lakshan De Silva', 'MALE', '2001-12-25', '+94 76 123 4507', '19 Beach Road, Negombo'],
  ['Chathurika Senanayake', 'FEMALE', '1986-04-11', '+94 70 123 4508', '74 Park Avenue, Colombo 05'],
  ['Roshan Fonseka', 'MALE', '1979-08-06', '+94 77 123 4509', '5 Station Road, Gampaha'],
  ['Amaya Liyanage', 'FEMALE', '1997-02-19', '+94 71 123 4510', '31 Rajapihilla Mawatha, Kandy'],
  ['Dinesh Abeysekara', 'MALE', '1990-06-27', '+94 76 123 4511', '22 Fort Road, Galle'],
  ['Sachini Peiris', 'FEMALE', '1993-10-15', '+94 70 123 4512', '9 Church Street, Moratuwa'],
  ['Thilina Gamage', 'MALE', '1985-01-08', '+94 77 123 4513', '48 New Road, Ratnapura'],
  ['Nethmi Ekanayake', 'FEMALE', '2000-05-03', '+94 71 123 4514', '15 Lake Road, Anuradhapura'],
  ['Asanka Ranasinghe', 'MALE', '1972-09-21', '+94 76 123 4515', '66 High Level Road, Nugegoda'],
  ['Piyumi Weerasinghe', 'FEMALE', '1989-12-12', '+94 70 123 4516', '2 Sea View Lane, Trincomalee'],
  ['Kavinda Mendis', 'MALE', '1996-03-29', '+94 77 123 4517', '38 Kandy Road, Kadawatha'],
  ['Dulani Amarasinghe', 'FEMALE', '1981-07-17', '+94 71 123 4518', '11 Market Street, Badulla'],
  ['Shehan Cooray', 'MALE', '1998-11-05', '+94 76 123 4519', '53 Old Road, Panadura'],
  ['Madhavi Jayawardena', 'FEMALE', '1994-02-24', '+94 70 123 4520', '7 Garden Close, Battaramulla'],
].map(([fullName, gender, dateOfBirth, phone, address]) => ({
  fullName,
  gender,
  dateOfBirth,
  phone,
  address,
  email: `${fullName.toLowerCase().replace(/\s+/g, '.')}@example.com`,
}));

export const VISIT_REASONS = [
  'Routine check-up and blood pressure review',
  'Persistent headache for the past two weeks',
  'Follow-up on previous consultation',
  'Chest discomfort when climbing stairs',
  'Skin rash that is not improving',
  'Knee pain after a sports injury',
  'Child vaccination and growth check',
  'Blurred vision when reading',
  'Recurring sore throat and blocked nose',
  'Review of recent laboratory results',
  'Lower back pain when sitting for long periods',
  'General consultation',
];

/**
 * The 30 demo appointments: day offset from today, status, and optionally a
 * fixed doctor/patient index so the demo accounts have plenty to show.
 * Past ones (negative offsets) are spread over five months to feed the charts.
 */
export const APPOINTMENT_PLAN = [
  { offset: -150, status: 'COMPLETED', doctor: 0, patient: 0 },
  { offset: -141, status: 'COMPLETED' },
  { offset: -128, status: 'CANCELLED', statusReason: 'Patient travelling abroad' },
  { offset: -115, status: 'COMPLETED', doctor: 0 },
  { offset: -101, status: 'COMPLETED' },
  { offset: -95, status: 'NO_SHOW', patient: 0 },
  { offset: -88, status: 'COMPLETED' },
  { offset: -75, status: 'COMPLETED' },
  { offset: -66, status: 'REJECTED', statusReason: 'Doctor attending a medical conference' },
  { offset: -58, status: 'COMPLETED', doctor: 0 },
  { offset: -50, status: 'COMPLETED' },
  { offset: -43, status: 'CANCELLED', statusReason: 'Feeling better, no longer needed' },
  { offset: -37, status: 'COMPLETED', patient: 0 },
  { offset: -30, status: 'COMPLETED' },
  { offset: -24, status: 'NO_SHOW' },
  { offset: -17, status: 'COMPLETED' },
  { offset: -11, status: 'COMPLETED' },
  { offset: -6, status: 'CANCELLED', statusReason: 'Schedule conflict at work' },
  { offset: -1, status: 'CONFIRMED', doctor: 0, patient: 0 },
  { offset: -1, status: 'CONFIRMED', doctor: 0 },
  { offset: 1, status: 'CONFIRMED', doctor: 0, patient: 0 },
  { offset: 1, status: 'PENDING', doctor: 0 },
  { offset: 2, status: 'PENDING', patient: 0 },
  { offset: 2, status: 'CONFIRMED' },
  { offset: 3, status: 'PENDING', doctor: 0 },
  { offset: 4, status: 'CONFIRMED', patient: 0 },
  { offset: 5, status: 'PENDING', doctor: 0 },
  { offset: 6, status: 'CANCELLED', statusReason: 'Booked by mistake', patient: 0 },
  { offset: 8, status: 'PENDING', doctor: 0 },
  { offset: 10, status: 'CONFIRMED' },
];
