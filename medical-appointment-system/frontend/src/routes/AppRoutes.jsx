/**
 * Route table of the application.
 *
 * The public website loads immediately; each dashboard is a separate bundle
 * that is downloaded only when a user with that role opens it.
 */
import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { GuestRoute, ProtectedRoute } from './ProtectedRoute';
import { PublicLayout } from '../components/layout/PublicLayout';
import { AuthLayout } from '../components/layout/AuthLayout';
import { LoadingScreen } from '../components/common';

import HomePage from '../pages/public/HomePage';
import DoctorsPage from '../pages/public/DoctorsPage';
import DoctorDetailsPage from '../pages/public/DoctorDetailsPage';
import AboutPage from '../pages/public/AboutPage';
import ContactPage from '../pages/public/ContactPage';
import NotFoundPage from '../pages/public/NotFoundPage';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';
import AuthActionPage from '../pages/auth/AuthActionPage';

const DashboardLayout = lazy(() => import('../components/layout/DashboardLayout').then((module) => ({ default: module.DashboardLayout })));
const NotificationsPage = lazy(() => import('../pages/shared/NotificationsPage'));

const PatientOverview = lazy(() => import('../pages/patient/PatientOverviewPage'));
const PatientFindDoctors = lazy(() => import('../pages/patient/FindDoctorsPage'));
const PatientBookAppointment = lazy(() => import('../pages/patient/BookAppointmentPage'));
const PatientAppointments = lazy(() => import('../pages/patient/MyAppointmentsPage'));
const PatientHistory = lazy(() => import('../pages/patient/AppointmentHistoryPage'));
const PatientProfile = lazy(() => import('../pages/patient/PatientProfilePage'));
const PatientSettings = lazy(() => import('../pages/patient/PatientSettingsPage'));

const DoctorOverview = lazy(() => import('../pages/doctor/DoctorOverviewPage'));
const DoctorSchedule = lazy(() => import('../pages/doctor/DoctorSchedulePage'));
const DoctorRequests = lazy(() => import('../pages/doctor/AppointmentRequestsPage'));
const DoctorUpcoming = lazy(() => import('../pages/doctor/UpcomingAppointmentsPage'));
const DoctorHistory = lazy(() => import('../pages/doctor/DoctorHistoryPage'));
const DoctorAvailability = lazy(() => import('../pages/doctor/ManageAvailabilityPage'));
const DoctorPatients = lazy(() => import('../pages/doctor/DoctorPatientsPage'));
const DoctorProfile = lazy(() => import('../pages/doctor/DoctorProfilePage'));

const AdminOverview = lazy(() => import('../pages/admin/AdminOverviewPage'));
const AdminDoctors = lazy(() => import('../pages/admin/ManageDoctorsPage'));
const AdminPatients = lazy(() => import('../pages/admin/ManagePatientsPage'));
const AdminAppointments = lazy(() => import('../pages/admin/ManageAppointmentsPage'));
const AdminSpecializations = lazy(() => import('../pages/admin/SpecializationsPage'));
const AdminReports = lazy(() => import('../pages/admin/ReportsPage'));
const AdminLogs = lazy(() => import('../pages/admin/ActivityLogsPage'));
const AdminSettings = lazy(() => import('../pages/admin/AdminSettingsPage'));

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        {/* Public website */}
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="doctors" element={<DoctorsPage />} />
          <Route path="doctors/:doctorId" element={<DoctorDetailsPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Authentication */}
        <Route element={<AuthLayout />}>
          <Route element={<GuestRoute />}>
            <Route path="login" element={<LoginPage />} />
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
          </Route>
          {/* Also completes the profile of an account that has none yet, so it is not guest-only. */}
          <Route path="register" element={<RegisterPage />} />
          <Route path="auth/action" element={<AuthActionPage />} />
        </Route>

        {/* Patient dashboard */}
        <Route element={<ProtectedRoute roles={['patient']} />}>
          <Route path="patient" element={<DashboardLayout />}>
            <Route index element={<PatientOverview />} />
            <Route path="doctors" element={<PatientFindDoctors />} />
            <Route path="book" element={<PatientBookAppointment />} />
            <Route path="appointments" element={<PatientAppointments />} />
            <Route path="history" element={<PatientHistory />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<PatientProfile />} />
            <Route path="settings" element={<PatientSettings />} />
          </Route>
        </Route>

        {/* Doctor dashboard */}
        <Route element={<ProtectedRoute roles={['doctor']} />}>
          <Route path="doctor" element={<DashboardLayout />}>
            <Route index element={<DoctorOverview />} />
            <Route path="schedule" element={<DoctorSchedule />} />
            <Route path="requests" element={<DoctorRequests />} />
            <Route path="upcoming" element={<DoctorUpcoming />} />
            <Route path="history" element={<DoctorHistory />} />
            <Route path="availability" element={<DoctorAvailability />} />
            <Route path="patients" element={<DoctorPatients />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<DoctorProfile />} />
          </Route>
        </Route>

        {/* Administrator dashboard */}
        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route path="admin" element={<DashboardLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path="doctors" element={<AdminDoctors />} />
            <Route path="patients" element={<AdminPatients />} />
            <Route path="appointments" element={<AdminAppointments />} />
            <Route path="specializations" element={<AdminSpecializations />} />
            <Route path="reports" element={<AdminReports />} />
            <Route path="logs" element={<AdminLogs />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
