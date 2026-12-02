import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, Banknote, Briefcase, CalendarDays, Check, Clock, GraduationCap, SearchX, Timer } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
  SkeletonRows,
} from '../../components/common';
import { BookingPanel } from '../../components/appointments/BookingPanel';
import { doctorApi, supportApi } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { summarizeWorkingDays } from '../../utils/constants';
import { cn, formatCurrency, formatTimeRange, todayInZone } from '../../utils/format';

const STEPS = ['Choose a doctor', 'Pick a date and time', 'Confirm your booking'];

/** Progress indicator: steps before `current` are ticked. */
function Steps({ current }) {
  return (
    <ol className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm" aria-label="Booking steps">
      {STEPS.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={label} className="flex items-center gap-2" aria-current={active ? 'step' : undefined}>
            <span
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                done ? 'bg-emerald-600 text-white' : active ? 'bg-primary-600 text-white' : 'bg-slate-200 text-slate-600',
              )}
            >
              {done ? <Check className="h-4 w-4" aria-hidden="true" /> : index + 1}
            </span>
            <span className={cn('font-medium', active ? 'text-ink' : 'text-muted')}>{label}</span>
            {index < STEPS.length - 1 ? <span className="mx-1 hidden h-px w-8 bg-slate-300 sm:block" aria-hidden="true" /> : null}
          </li>
        );
      })}
    </ol>
  );
}

/** Step 1: searchable list of active doctors (SOAP: SearchDoctors, GetSpecializations). */
function DoctorChooser({ onSelect }) {
  const [query, setQuery] = useState('');
  const [specializationId, setSpecializationId] = useState('');
  const debouncedQuery = useDebounce(query.trim());
  const specializations = useSoapQuery(() => supportApi.specializations(), []);
  const doctors = useSoapQuery(
    () => doctorApi.search({ query: debouncedQuery, specializationId }),
    [debouncedQuery, specializationId],
  );
  const list = doctors.data?.doctors || [];
  const pagination = usePagination(list, 6);
  const hasFilters = Boolean(query || specializationId);
  const clearFilters = () => {
    setQuery('');
    setSpecializationId('');
  };

  return (
    <Card padded={false}>
      <div className="border-b border-line p-5 sm:p-6">
        <CardHeader title="Who would you like to see?" description="Select a doctor to view their free time slots." className="mb-4" />
        <div className="flex flex-col gap-3 sm:flex-row">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search by doctor name or qualification"
            label="Search doctors"
            className="flex-1"
          />
          <Select
            aria-label="Filter by specialization"
            value={specializationId}
            onChange={(event) => setSpecializationId(event.target.value)}
            placeholder="All specializations"
            options={(specializations.data?.specializations || []).map((item) => ({
              value: item.specializationId,
              label: item.name,
            }))}
            wrapperClassName="sm:w-60"
          />
        </div>
      </div>

      <div className="px-5 pb-5 sm:px-6 sm:pb-6" aria-live="polite">
        {doctors.loading ? (
          <SkeletonRows rows={5} />
        ) : doctors.error ? (
          <ErrorState error={doctors.error} onRetry={doctors.refetch} title="The doctors could not be loaded" />
        ) : list.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No doctors match your search"
            description="Try a different name or choose another specialization."
            action={
              hasFilters ? (
                <Button variant="outline" onClick={clearFilters}>
                  Show all doctors
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            <ul className="divide-y divide-line">
              {pagination.pageItems.map((doctor) => (
                <li key={doctor.doctorId} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <Avatar name={doctor.fullName} src={doctor.profileImage} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{doctor.fullName}</p>
                      <p className="truncate text-xs font-medium text-primary-600">{doctor.specializationName || 'General practice'}</p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {doctor.experience} yrs experience - {summarizeWorkingDays(doctor.workingDays)} -{' '}
                        {formatCurrency(doctor.consultationFee)}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="subtle"
                    onClick={() => onSelect(doctor.doctorId)}
                    className="sm:w-auto"
                    fullWidth
                    aria-label={`Select ${doctor.fullName}`}
                  >
                    Select
                  </Button>
                </li>
              ))}
            </ul>
            <Pagination {...pagination} onChange={pagination.setPage} />
          </>
        )}
      </div>
    </Card>
  );
}

function DoctorSummary({ doctor, availability, onChange }) {
  const hours = availability
    ? formatTimeRange(availability.startTime, availability.endTime)
    : doctor.workingHours
      ? formatTimeRange(doctor.workingHours.startTime, doctor.workingHours.endTime)
      : null;
  const duration = availability?.appointmentDuration || doctor.appointmentDuration;
  const workingDays = availability?.workingDays || doctor.workingDays || [];
  const facts = [
    { icon: GraduationCap, label: 'Qualifications', value: doctor.qualifications },
    { icon: Briefcase, label: 'Experience', value: `${doctor.experience} years` },
    { icon: CalendarDays, label: 'Working days', value: summarizeWorkingDays(workingDays) },
    hours ? { icon: Clock, label: 'Working hours', value: hours } : null,
    duration ? { icon: Timer, label: 'Appointment length', value: `${duration} minutes` } : null,
    { icon: Banknote, label: 'Consultation fee', value: `${formatCurrency(doctor.consultationFee)} (paid at the hospital)` },
  ].filter(Boolean);

  return (
    <Card className="lg:sticky lg:top-24">
      <div className="flex items-start gap-4">
        <Avatar name={doctor.fullName} src={doctor.profileImage} size="lg" square />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold">{doctor.fullName}</h2>
          <p className="text-sm font-medium text-primary-600">{doctor.specializationName || 'General practice'}</p>
          <Badge tone="green" dot className="mt-2">
            Accepting appointments
          </Badge>
        </div>
      </div>

      <dl className="mt-5 space-y-3.5">
        {facts.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-start gap-3">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <div className="min-w-0">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="text-sm font-medium break-words text-ink">{value}</dd>
            </div>
          </div>
        ))}
      </dl>

      {doctor.biography ? <p className="mt-5 border-t border-line pt-4 text-sm leading-relaxed text-slate-600">{doctor.biography}</p> : null}

      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" icon={ArrowLeftRight} onClick={onChange}>
          Change doctor
        </Button>
        <Button variant="ghost" size="sm" to={`/doctors/${doctor.doctorId}`}>
          Full profile
        </Button>
      </div>
    </Card>
  );
}

const validDate = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value || '') && value >= todayInZone() ? value : '');
const validTime = (value) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(value || '') ? value : '');

/** Step 2 and 3: the chosen doctor next to the slot picker and the confirmation. */
function DoctorBooking({ doctorId, initialDate, initialTime, onChangeDoctor }) {
  const [hasBooked, setHasBooked] = useState(false);
  const query = useSoapQuery(() => doctorApi.get(doctorId), [doctorId]);

  if (query.loading) {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" role="status" aria-label="Loading doctor">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-[28rem] rounded-2xl" />
      </div>
    );
  }

  if (query.error || !query.data?.doctor) {
    const notFound = query.error?.code === 'NOT_FOUND' || !query.error;
    return (
      <Card>
        <ErrorState
          error={
            notFound
              ? { message: 'This doctor could not be found or is no longer accepting appointments. Please choose another doctor.' }
              : query.error
          }
          onRetry={notFound ? undefined : query.refetch}
          title={notFound ? 'Doctor not available' : 'The doctor could not be loaded'}
          className="pb-4"
        />
        <div className="flex justify-center pb-8">
          <Button onClick={onChangeDoctor}>Choose another doctor</Button>
        </div>
      </Card>
    );
  }

  const { doctor, availability } = query.data;

  if (doctor.accountStatus !== 'ACTIVE') {
    return (
      <Card>
        <ErrorState
          error={{ message: `${doctor.fullName} is not accepting appointments at the moment. Please choose another doctor.` }}
          title="Doctor not available"
          className="pb-4"
        />
        <div className="flex justify-center pb-8">
          <Button onClick={onChangeDoctor}>Choose another doctor</Button>
        </div>
      </Card>
    );
  }

  return (
    <>
      <Steps current={hasBooked ? 3 : 1} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <DoctorSummary doctor={doctor} availability={availability} onChange={onChangeDoctor} />
        <Card>
          {hasBooked ? null : <CardHeader title="Choose your appointment time" description="All times are shown in Sri Lanka time (Asia/Colombo)." />}
          <BookingPanel
            key={doctor.doctorId}
            doctor={doctor}
            availability={availability}
            initialDate={initialDate}
            initialTime={initialDate ? initialTime : ''}
            onBooked={() => setHasBooked(true)}
          />
        </Card>
      </div>
    </>
  );
}

/**
 * Booking page of the patient dashboard.
 *   /patient/book                              -> step 1, choose a doctor
 *   /patient/book?doctorId=DOC001              -> date, time, reason, confirm
 *   /patient/book?doctorId=DOC001&date=2026-12-10&time=10:30   (pre-selected slot)
 */
export default function BookAppointmentPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const doctorId = (searchParams.get('doctorId') || '').trim();

  return (
    <>
      <PageHeader
        title="Book an appointment"
        description="Booking is free of charge. The doctor confirms each request."
        actions={
          <Button to="/patient/appointments" variant="outline" icon={CalendarDays}>
            My appointments
          </Button>
        }
      />
      {doctorId ? (
        <DoctorBooking
          key={doctorId}
          doctorId={doctorId}
          initialDate={validDate(searchParams.get('date'))}
          initialTime={validTime(searchParams.get('time'))}
          onChangeDoctor={() => setSearchParams({})}
        />
      ) : (
        <>
          <Steps current={0} />
          <DoctorChooser onSelect={(id) => setSearchParams({ doctorId: id })} />
        </>
      )}
    </>
  );
}
