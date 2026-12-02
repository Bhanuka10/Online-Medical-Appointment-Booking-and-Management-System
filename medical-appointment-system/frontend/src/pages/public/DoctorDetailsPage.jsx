import { Link, useParams } from 'react-router-dom';
import { Banknote, Briefcase, CalendarDays, ChevronRight, Clock, Coffee, GraduationCap, Timer } from 'lucide-react';
import { BookingPanel } from '../../components/appointments/BookingPanel';
import { availabilityOf } from '../../components/doctors/DoctorCard';
import { Avatar, Badge, Button, Card, CardHeader, ErrorState, Skeleton } from '../../components/common';
import { doctorApi } from '../../services/api';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { DAYS_OF_WEEK } from '../../utils/constants';
import { cn, formatCurrency, formatDate, formatTimeRange, todayInZone } from '../../utils/format';

function Fact({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-medium tracking-wide text-muted uppercase">{label}</dt>
        <dd className="mt-0.5 text-sm font-semibold text-ink">{children}</dd>
      </div>
    </div>
  );
}

function LoadingProfile() {
  return (
    <div className="container-page grid gap-6 py-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" role="status" aria-label="Loading doctor profile">
      <div className="space-y-6">
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
      <Skeleton className="h-[32rem] rounded-2xl" />
    </div>
  );
}

/** Public doctor profile with the booking panel (SOAP: GetDoctorById, GetAvailableSlots, BookAppointment). */
export default function DoctorDetailsPage() {
  const { doctorId } = useParams();
  const { data, loading, error, refetch } = useSoapQuery(() => doctorApi.get(doctorId), [doctorId]);

  if (loading) return <LoadingProfile />;
  if (error) {
    return (
      <div className="container-page py-16">
        <ErrorState
          error={error}
          onRetry={error.code === 'NOT_FOUND' ? undefined : refetch}
          title={error.code === 'NOT_FOUND' ? 'Doctor not found' : 'The doctor profile could not be loaded'}
        />
        <div className="text-center">
          <Button to="/doctors" variant="outline">
            Back to all doctors
          </Button>
        </div>
      </div>
    );
  }

  const { doctor, availability } = data;
  const status = availabilityOf(doctor);
  const today = todayInZone();
  const workingDays = availability?.workingDays || doctor.workingDays || [];
  const upcomingBlocked = (availability?.blockedDates || []).filter((item) => item.date >= today).slice(0, 5);

  return (
    <div className="container-page py-8">
      <nav className="mb-6 flex items-center gap-1.5 text-sm text-muted" aria-label="Breadcrumb">
        <Link to="/doctors" className="hover:text-primary-700">
          Doctors
        </Link>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
        <span className="truncate font-medium text-ink" aria-current="page">
          {doctor.fullName}
        </span>
      </nav>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <Card>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <Avatar name={doctor.fullName} src={doctor.profileImage} size="xl" square />
              <div className="min-w-0">
                <h1 className="text-2xl font-extrabold sm:text-3xl">{doctor.fullName}</h1>
                <p className="mt-1 text-base font-medium text-primary-600">{doctor.specializationName}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge tone={status.tone} dot>
                    {status.label}
                  </Badge>
                  {doctor.accountStatus !== 'ACTIVE' ? <Badge tone="slate">Not accepting bookings</Badge> : null}
                </div>
              </div>
            </div>
            <dl className="mt-6 grid gap-5 border-t border-line pt-6 sm:grid-cols-2">
              <Fact icon={GraduationCap} label="Qualifications">{doctor.qualifications}</Fact>
              <Fact icon={Briefcase} label="Experience">{doctor.experience} years</Fact>
              <Fact icon={Banknote} label="Consultation fee">{formatCurrency(doctor.consultationFee)}</Fact>
              <Fact icon={Timer} label="Appointment length">
                {availability?.appointmentDuration || doctor.appointmentDuration || 30} minutes
              </Fact>
            </dl>
          </Card>

          <Card>
            <CardHeader title={`About ${doctor.fullName}`} />
            <p className="text-sm leading-relaxed whitespace-pre-line text-slate-600">
              {doctor.biography || 'This doctor has not added a biography yet.'}
            </p>
          </Card>

          <Card>
            <CardHeader title="Weekly schedule" description="All times are Sri Lanka time (Asia/Colombo)." />
            <ul className="flex flex-wrap gap-2" aria-label="Working days">
              {DAYS_OF_WEEK.map((day) => {
                const working = workingDays.includes(day.value);
                return (
                  <li
                    key={day.value}
                    className={cn(
                      'flex h-12 w-14 flex-col items-center justify-center rounded-xl border text-xs font-semibold',
                      working ? 'border-primary-200 bg-primary-50 text-primary-700' : 'border-line bg-slate-50 text-slate-400',
                    )}
                    aria-label={`${day.label}: ${working ? 'working day' : 'day off'}`}
                  >
                    {day.short}
                    <span className="text-[11px] font-medium">{working ? 'Open' : 'Off'}</span>
                  </li>
                );
              })}
            </ul>
            {availability ? (
              <dl className="mt-5 grid gap-5 sm:grid-cols-2">
                <Fact icon={Clock} label="Working hours">{formatTimeRange(availability.startTime, availability.endTime)}</Fact>
                <Fact icon={Coffee} label="Breaks">
                  {availability.breaks.length > 0
                    ? availability.breaks.map((item) => `${item.label ? `${item.label}: ` : ''}${formatTimeRange(item.startTime, item.endTime)}`).join(', ')
                    : 'None'}
                </Fact>
              </dl>
            ) : null}
            {upcomingBlocked.length > 0 ? (
              <div className="mt-5 rounded-xl bg-amber-50 p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                  <CalendarDays className="h-4 w-4" aria-hidden="true" /> Unavailable dates
                </p>
                <ul className="mt-2 space-y-1 text-sm text-amber-800">
                  {upcomingBlocked.map((item) => (
                    <li key={item.date}>
                      {formatDate(item.date)}
                      {item.reason ? ` - ${item.reason}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Card>
        </div>

        <Card className="lg:sticky lg:top-24" id="book">
          <CardHeader title="Book an appointment" description="Choose a date and a free time slot." />
          {doctor.accountStatus === 'ACTIVE' ? (
            <BookingPanel doctor={doctor} availability={availability} />
          ) : (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-muted">This doctor is not accepting appointments at the moment.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
