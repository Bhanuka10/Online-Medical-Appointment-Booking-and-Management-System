/** Sidebar navigation of the three dashboards and the public site menu. */
import {
  Activity,
  BarChart3,
  Bell,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  Clock,
  History,
  Inbox,
  LayoutDashboard,
  Search,
  Settings,
  Stethoscope,
  Tags,
  UserRound,
  Users,
} from 'lucide-react';

export const PUBLIC_NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/doctors', label: 'Doctors' },
  { to: '/about', label: 'About us' },
  { to: '/contact', label: 'Contact' },
];

export const DASHBOARD_NAV = {
  patient: [
    { to: '/patient', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/patient/doctors', label: 'Find Doctors', icon: Search },
    { to: '/patient/book', label: 'Book Appointment', icon: CalendarPlus },
    { to: '/patient/appointments', label: 'My Appointments', icon: CalendarCheck },
    { to: '/patient/history', label: 'Appointment History', icon: History },
    { to: '/patient/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
    { to: '/patient/profile', label: 'My Profile', icon: UserRound },
    { to: '/patient/settings', label: 'Settings', icon: Settings },
  ],
  doctor: [
    { to: '/doctor', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/doctor/schedule', label: 'My Schedule', icon: CalendarDays },
    { to: '/doctor/requests', label: 'Appointment Requests', icon: Inbox },
    { to: '/doctor/upcoming', label: 'Upcoming Appointments', icon: CalendarClock },
    { to: '/doctor/history', label: 'Appointment History', icon: History },
    { to: '/doctor/availability', label: 'Manage Availability', icon: Clock },
    { to: '/doctor/patients', label: 'Patient Information', icon: Users },
    { to: '/doctor/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
    { to: '/doctor/profile', label: 'My Profile', icon: UserRound },
  ],
  admin: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/doctors', label: 'Manage Doctors', icon: Stethoscope },
    { to: '/admin/patients', label: 'Manage Patients', icon: Users },
    { to: '/admin/appointments', label: 'Manage Appointments', icon: ClipboardList },
    { to: '/admin/specializations', label: 'Specializations', icon: Tags },
    { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3 },
    { to: '/admin/logs', label: 'Activity Logs', icon: Activity },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
    { to: '/admin/settings', label: 'Settings', icon: Settings },
  ],
};
