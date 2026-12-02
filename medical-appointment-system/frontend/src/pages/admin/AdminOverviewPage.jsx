import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  Hourglass,
  RefreshCw,
  Stethoscope,
  Tags,
  UserPlus,
  Users,
} from 'lucide-react';
import { StatusDonut } from '../../components/charts/Charts';
import {
  Avatar,
  Button,
  Card,
  CardHeader,
  DataTable,
  EmptyState,
  ErrorState,
  PageHeader,
  SkeletonRows,
  StatCard,
  StatusBadge,
} from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { adminApi } from '../../services/api';
import { formatDate, formatNumber, formatTimeRange, timeAgo } from '../../utils/format';

const QUICK_LINKS = [
  { to: '/admin/doctors', label: 'Manage doctors', text: 'Add doctors and edit their profiles', icon: Stethoscope },
  { to: '/admin/patients', label: 'Manage patients', text: 'Review and update patient accounts', icon: Users },
  { to: '/admin/appointments', label: 'Manage appointments', text: 'Confirm, move or cancel bookings', icon: ClipboardList },
  { to: '/admin/specializations', label: 'Specializations', text: 'Maintain the medical departments', icon: Tags },
  { to: '/admin/reports', label: 'Reports & analytics', text: 'Booking trends and performance', icon: BarChart3 },
];

const APPOINTMENT_COLUMNS = [
  {
    key: 'patient',
    header: 'Patient',
    render: (row) => (
      <div className="flex items-center gap-3">
        <Avatar name={row.patientName || 'Patient'} size="sm" />
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">{row.patientName || row.patientId}</p>
          <p className="truncate text-xs text-muted">{row.appointmentId}</p>
        </div>
      </div>
    ),
  },
  {
    key: 'doctor',
    header: 'Doctor',
    hideBelow: '2xl',
    render: (row) => (
      <div className="min-w-0">
        <p className="truncate text-ink">{row.doctorName || row.doctorId}</p>
        <p className="truncate text-xs text-muted">{row.specializationName}</p>
      </div>
    ),
  },
  {
    key: 'when',
    header: 'Date & time',
    render: (row) => (
      <div className="whitespace-nowrap">
        <p className="text-ink">{formatDate(row.appointmentDate)}</p>
        <p className="text-xs text-muted">{formatTimeRange(row.startTime, row.endTime)}</p>
      </div>
    ),
  },
  { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
];

/** Administrator home: headline numbers, status mix and the latest activity (SOAP: GetDashboardStatistics). */
export default function AdminOverviewPage() {
  const { user } = useAuth();
  const dashboard = useSoapQuery(() => adminApi.dashboard(), []);
  const stats = dashboard.data?.statistics;
  const loading = dashboard.loading;

  const statusData = stats
    ? [
        { label: 'PENDING', count: stats.pendingAppointments },
        { label: 'CONFIRMED', count: stats.confirmedAppointments },
        { label: 'COMPLETED', count: stats.completedAppointments },
        { label: 'CANCELLED', count: stats.cancelledAppointments },
        { label: 'REJECTED', count: stats.rejectedAppointments },
        { label: 'NO_SHOW', count: stats.noShowAppointments },
      ]
    : [];
  const number = (value) => formatNumber(value ?? 0);

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${user?.fullName?.split(' ')[0] || 'Administrator'}`}
        description="A live summary of the hospital's patients, doctors and appointments."
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} onClick={() => dashboard.refetch({ silent: false })} disabled={loading}>
              Refresh
            </Button>
            <Button to="/admin/doctors?add=1" icon={UserPlus}>
              Add doctor
            </Button>
          </>
        }
      />

      {dashboard.error ? (
        <Card>
          <ErrorState error={dashboard.error} onRetry={dashboard.refetch} title="The dashboard could not be loaded" />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard label="Registered patients" value={number(stats?.totalPatients)} icon={Users} tone="blue" loading={loading} />
            <StatCard
              label="Active doctors"
              value={number(stats?.activeDoctors)}
              icon={Stethoscope}
              tone="teal"
              loading={loading}
              hint={stats ? `${number(stats.totalDoctors)} doctor accounts in total` : undefined}
            />
            <StatCard label="Appointments today" value={number(stats?.todayAppointments)} icon={CalendarClock} tone="violet" loading={loading} />
            <StatCard
              label="Pending requests"
              value={number(stats?.pendingAppointments)}
              icon={Hourglass}
              tone="amber"
              loading={loading}
              hint="Waiting for a doctor's confirmation"
            />
            <StatCard label="Total appointments" value={number(stats?.totalAppointments)} icon={CalendarCheck} tone="green" loading={loading} />
            <StatCard label="Specializations" value={number(stats?.totalSpecializations)} icon={Tags} tone="slate" loading={loading} />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-5">
            <Card className="xl:col-span-3">
              <CardHeader
                title="Appointments by status"
                description="Every appointment recorded in the system"
                action={
                  <Button to="/admin/reports" variant="ghost" size="sm" iconRight={ArrowRight}>
                    Full report
                  </Button>
                }
              />
              {loading ? <SkeletonRows rows={3} /> : <StatusDonut data={statusData} />}
            </Card>

            <Card className="xl:col-span-2">
              <CardHeader title="Quick actions" description="Jump straight to a management area" />
              <ul className="-mx-2 space-y-1">
                {QUICK_LINKS.map(({ to, label, text, icon: Icon }) => (
                  <li key={to}>
                    <Link to={to} className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-slate-50">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-ink">{label}</span>
                        <span className="block truncate text-xs text-muted">{text}</span>
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-primary-600" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-5">
            <Card padded={false} className="xl:col-span-3">
              <CardHeader
                className="mb-0 px-5 pt-5 pb-4 sm:px-6"
                title="Latest bookings"
                description="The most recently created appointments"
                action={
                  <Button to="/admin/appointments" variant="ghost" size="sm" iconRight={ArrowRight}>
                    View all
                  </Button>
                }
              />
              <DataTable
                caption="Latest bookings"
                columns={APPOINTMENT_COLUMNS}
                rows={dashboard.data?.recentAppointments || []}
                rowKey={(row) => row.appointmentId}
                loading={loading}
                emptyIcon={CalendarCheck}
                emptyTitle="No appointments yet"
                emptyDescription="Bookings appear here as soon as patients make them."
              />
            </Card>

            <Card className="xl:col-span-2">
              <CardHeader
                title="New patients"
                description="Most recent registrations"
                action={
                  <Button to="/admin/patients" variant="ghost" size="sm" iconRight={ArrowRight}>
                    View all
                  </Button>
                }
              />
              {loading ? (
                <SkeletonRows rows={5} />
              ) : (dashboard.data?.recentPatients || []).length === 0 ? (
                <EmptyState icon={Users} title="No patients yet" description="Newly registered patients are listed here." className="py-8" />
              ) : (
                <ul className="divide-y divide-line">
                  {dashboard.data.recentPatients.map((patient) => (
                    <li key={patient.patientId} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <Avatar name={patient.fullName} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{patient.fullName}</p>
                        <p className="truncate text-xs text-muted">{patient.email || patient.patientId}</p>
                      </div>
                      <span className="shrink-0 text-xs text-muted">{timeAgo(patient.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
