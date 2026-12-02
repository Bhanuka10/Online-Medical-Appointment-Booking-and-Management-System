import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Ban,
  CalendarClock,
  Copy,
  Eye,
  KeyRound,
  Pencil,
  RefreshCw,
  Stethoscope,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { StatusDonut } from '../../components/charts/Charts';
import {
  AccountBadge,
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  DetailItem,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  SkeletonRows,
  StatCard,
  Textarea,
} from '../../components/common';
import { AvailabilityEditor } from '../../components/doctor/AvailabilityEditor';
import { useDialog } from '../../components/doctor/appointmentHelpers';
import { adminApi, doctorApi, supportApi } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { summarizeWorkingDays } from '../../utils/constants';
import { formatCurrency, formatDateTime, formatNumber, formatTime } from '../../utils/format';
import { applyFieldErrors, fields } from '../../utils/validation';

const doctorSchema = z.object({
  fullName: fields.fullName,
  email: fields.email,
  phone: fields.phone,
  specializationId: z.string().min(1, 'Choose a specialization'),
  qualifications: z.string().trim().min(2, 'Enter the qualifications').max(200, 'Keep it under 200 characters'),
  experience: z.number({ error: 'Enter the years of experience' }).int('Use whole years').min(0, 'Cannot be negative').max(70, 'At most 70 years'),
  consultationFee: z.number({ error: 'Enter the consultation fee' }).min(0, 'Cannot be negative').max(1000000, 'Fee is too large'),
  biography: z.string().trim().max(2000, 'Keep it under 2000 characters'),
  profileImage: z
    .string()
    .trim()
    .max(500, 'Image URL is too long')
    .refine((value) => value === '' || /^https?:\/\/\S+$/i.test(value), 'Enter an http(s) image URL or leave it empty'),
});
const FIELDS = Object.keys(doctorSchema.shape);
const EMPTY = { fullName: 'Dr. ', email: '', phone: '', specializationId: '', qualifications: '', experience: 0, consultationFee: 2500, biography: '', profileImage: '' };

/** Add (AddDoctor) or edit (UpdateDoctor) a doctor. */
function DoctorFormModal({ open, onClose, doctor, specializations, onSaved }) {
  const editing = Boolean(doctor);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({ resolver: zodResolver(doctorSchema), defaultValues: EMPTY });

  useEffect(() => {
    if (!open) return;
    reset(
      doctor
        ? {
            fullName: doctor.fullName,
            email: doctor.email || '',
            phone: doctor.phone || '',
            specializationId: doctor.specializationId,
            qualifications: doctor.qualifications || '',
            experience: doctor.experience ?? 0,
            consultationFee: doctor.consultationFee ?? 0,
            biography: doctor.biography || '',
            profileImage: doctor.profileImage || '',
          }
        : EMPTY,
    );
  }, [open, doctor, reset]);

  const submit = async (values) => {
    try {
      if (editing) {
        const changes = Object.fromEntries(FIELDS.filter((field) => field !== 'email' && dirtyFields[field]).map((field) => [field, values[field]]));
        const response = await doctorApi.update(doctor.doctorId, changes);
        toast.success('Doctor updated');
        onSaved(response.doctor);
      } else {
        const { biography, profileImage, ...required } = values;
        const response = await doctorApi.add({ ...required, biography: biography || undefined, profileImage: profileImage || undefined });
        toast.success(`${response.doctor.fullName} added`);
        onSaved(response.doctor, response.passwordSetupLink);
      }
      onClose();
    } catch (fault) {
      if (!applyFieldErrors(fault, setError, FIELDS)) toast.error(fault.message);
    }
  };

  return (
    <Modal
      open={open}
      onClose={isSubmitting ? undefined : onClose}
      size="lg"
      title={editing ? `Edit ${doctor.fullName}` : 'Add a doctor'}
      description={editing ? `Doctor ID ${doctor.doctorId}` : 'Creates the sign-in account, the doctor role and a default weekly schedule.'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="doctor-form" loading={isSubmitting} disabled={editing && !isDirty} icon={editing ? Pencil : UserPlus}>
            {editing ? 'Save changes' : 'Add doctor'}
          </Button>
        </>
      }
    >
      <form id="doctor-form" onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Input label="Full name" required error={errors.fullName?.message} {...register('fullName')} />
        <Input
          label="Email address"
          type="email"
          required
          readOnly={editing}
          className={editing ? 'bg-slate-50 text-slate-500' : undefined}
          hint={editing ? 'The sign-in email cannot be changed.' : 'Used to sign in.'}
          error={errors.email?.message}
          {...register('email')}
        />
        <Input label="Phone number" type="tel" required error={errors.phone?.message} {...register('phone')} />
        <Select
          label="Specialization"
          required
          placeholder="Select..."
          options={specializations.map((item) => ({ value: item.specializationId, label: item.name }))}
          error={errors.specializationId?.message}
          {...register('specializationId')}
        />
        <Input
          label="Qualifications"
          required
          wrapperClassName="sm:col-span-2"
          placeholder="MBBS (Colombo), MD (Cardiology)"
          error={errors.qualifications?.message}
          {...register('qualifications')}
        />
        <Input label="Experience (years)" type="number" min={0} max={70} required error={errors.experience?.message} {...register('experience', { valueAsNumber: true })} />
        <Input
          label="Consultation fee (LKR)"
          type="number"
          min={0}
          step={100}
          required
          error={errors.consultationFee?.message}
          {...register('consultationFee', { valueAsNumber: true })}
        />
        <Input label="Profile image URL" wrapperClassName="sm:col-span-2" placeholder="https://..." error={errors.profileImage?.message} {...register('profileImage')} />
        <Textarea label="Biography" rows={4} maxLength={2000} wrapperClassName="sm:col-span-2" error={errors.biography?.message} {...register('biography')} />
      </form>
    </Modal>
  );
}

/** Shows the one-time password set-up link returned by AddDoctor. */
function SetupLinkModal({ data, onClose }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data.link);
      toast.success('Link copied');
    } catch {
      toast.error('Copy failed - select the link and copy it manually.');
    }
  };
  return (
    <Modal
      open={Boolean(data)}
      onClose={onClose}
      title="Doctor account created"
      description={data ? `${data.doctor.fullName} - ${data.doctor.email}` : ''}
      footer={<Button onClick={onClose}>Done</Button>}
    >
      {data?.link ? (
        <>
          <p className="flex items-start gap-2 text-sm text-slate-600">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
            No password was sent over SOAP. Share this one-time link with the doctor so they can choose their own password.
          </p>
          <div className="mt-4 flex gap-2">
            <input readOnly value={data.link} onFocus={(event) => event.target.select()} className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 font-mono text-xs" aria-label="Password set-up link" />
            <Button variant="outline" icon={Copy} onClick={copy}>
              Copy
            </Button>
          </div>
        </>
      ) : (
        <p className="text-sm text-slate-600">
          The account was created. The doctor can use &quot;Forgot your password?&quot; on the sign-in page to choose a password.
        </p>
      )}
    </Modal>
  );
}

function DoctorDetailsModal({ doctor, open, onClose }) {
  const stats = useSoapQuery(() => supportApi.doctorStatistics(doctor.doctorId), [doctor?.doctorId], { enabled: Boolean(open && doctor) });
  if (!doctor) return null;
  const s = stats.data?.statistics;
  return (
    <Modal open={open} onClose={onClose} size="xl" title={doctor.fullName} description={`${doctor.specializationName} - ${doctor.doctorId}`}>
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <div className="flex items-center gap-4">
            <Avatar name={doctor.fullName} src={doctor.profileImage} size="lg" square />
            <div>
              <AccountBadge status={doctor.accountStatus} />
              <p className="mt-1 text-sm text-muted">Added {formatDateTime(doctor.createdAt)}</p>
            </div>
          </div>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <DetailItem label="Email">{doctor.email}</DetailItem>
            <DetailItem label="Phone">{doctor.phone}</DetailItem>
            <DetailItem label="Qualifications" className="sm:col-span-2">
              {doctor.qualifications}
            </DetailItem>
            <DetailItem label="Experience">{doctor.experience} years</DetailItem>
            <DetailItem label="Consultation fee">{formatCurrency(doctor.consultationFee)}</DetailItem>
            <DetailItem label="Working days">{summarizeWorkingDays(doctor.workingDays)}</DetailItem>
            <DetailItem label="Working hours">
              {doctor.workingHours ? `${formatTime(doctor.workingHours.startTime)} - ${formatTime(doctor.workingHours.endTime)}` : '-'}
            </DetailItem>
            <DetailItem label="Biography" className="sm:col-span-2">
              <span className="font-normal whitespace-pre-line text-slate-600">{doctor.biography}</span>
            </DetailItem>
          </dl>
        </div>
        <div>
          {stats.loading ? (
            <SkeletonRows rows={4} />
          ) : s ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <StatCard label="Total appointments" value={formatNumber(s.totalAppointments)} tone="blue" />
                <StatCard label="Patients" value={formatNumber(s.totalPatients)} tone="teal" />
                <StatCard label="Pending" value={formatNumber(s.pendingRequests)} tone="amber" />
                <StatCard label="Completed" value={formatNumber(s.completedAppointments)} tone="green" />
              </div>
              <div className="mt-5">
                <StatusDonut data={s.statusBreakdown} height={180} />
              </div>
            </>
          ) : (
            <p className="text-sm text-muted">Statistics are not available.</p>
          )}
        </div>
      </div>
    </Modal>
  );
}

/** Administrator doctor management (SOAP: AdminGetAllDoctors, AddDoctor, UpdateDoctor, DeactivateDoctor). */
export default function ManageDoctorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [specializationId, setSpecializationId] = useState('');
  const [accountStatus, setAccountStatus] = useState('');
  const search = useDebounce(query.trim());

  const specializations = useSoapQuery(() => supportApi.specializations(), []);
  const doctors = useSoapQuery(() => adminApi.doctors({ query: search, specializationId, accountStatus }), [search, specializationId, accountStatus]);
  const list = doctors.data?.doctors || [];
  const pagination = usePagination(list, 10);

  const form = useDialog();
  const view = useDialog();
  const schedule = useDialog();
  const deactivate = useDialog();
  const [setupLink, setSetupLink] = useState(null);
  const [reason, setReason] = useState('');
  const [busyId, setBusyId] = useState(null);

  // "Add doctor" buttons elsewhere link to ?add=1.
  const showForm = form.show;
  useEffect(() => {
    if (searchParams.get('add') === '1') {
      showForm(null);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, showForm]);

  const specializationOptions = useMemo(
    () => (specializations.data?.specializations || []).map((item) => ({ value: item.specializationId, label: item.name })),
    [specializations.data],
  );

  const onSaved = (doctor, link) => {
    doctors.refetch();
    if (link !== undefined || !form.item) setSetupLink({ doctor, link });
  };

  const confirmDeactivate = async () => {
    const doctor = deactivate.item;
    setBusyId(doctor.doctorId);
    try {
      const response = await doctorApi.deactivate(doctor.doctorId, reason.trim());
      toast.success(response.message);
      deactivate.close();
      doctors.refetch();
    } catch (fault) {
      toast.error(fault.message);
    } finally {
      setBusyId(null);
    }
  };

  const reactivate = async (doctor) => {
    setBusyId(doctor.doctorId);
    try {
      await doctorApi.update(doctor.doctorId, { accountStatus: 'ACTIVE' });
      toast.success(`${doctor.fullName} reactivated`, { description: 'The doctor can sign in and be booked again.' });
      doctors.refetch();
    } catch (fault) {
      toast.error(fault.message);
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    {
      key: 'doctor',
      header: 'Doctor',
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar name={row.fullName} src={row.profileImage} size="sm" square />
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{row.fullName}</p>
            <p className="truncate text-xs text-muted">
              {row.doctorId} - {row.experience} yrs
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'specialization',
      header: 'Specialization / fee',
      hideBelow: 'md',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-ink">{row.specializationName || '-'}</p>
          <p className="text-xs text-muted">{formatCurrency(row.consultationFee)}</p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      hideBelow: 'lg',
      render: (row) => (
        <div className="max-w-[11rem] min-w-0">
          <p className="truncate" title={row.email}>{row.email}</p>
          <p className="truncate text-xs text-muted">{row.phone}</p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (row) => <AccountBadge status={row.accountStatus} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (row) => (
        <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()} role="presentation">
          <Button size="icon" variant="ghost" aria-label={`View ${row.fullName}`} title="View" onClick={() => view.show(row)}>
            <Eye className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" aria-label={`Edit ${row.fullName}`} title="Edit" onClick={() => form.show(row)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" aria-label={`Schedule of ${row.fullName}`} title="Schedule" onClick={() => schedule.show(row)}>
            <CalendarClock className="h-4 w-4" />
          </Button>
          {row.accountStatus === 'ACTIVE' ? (
            <Button
              size="icon"
              variant="ghost"
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
              aria-label={`Deactivate ${row.fullName}`}
              title="Deactivate"
              onClick={() => {
                setReason('');
                deactivate.show(row);
              }}
            >
              <Ban className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              size="icon"
              variant="ghost"
              className="text-emerald-600 hover:bg-emerald-50"
              aria-label={`Reactivate ${row.fullName}`}
              title="Reactivate"
              loading={busyId === row.doctorId}
              onClick={() => reactivate(row)}
            >
              {busyId === row.doctorId ? null : <UserCheck className="h-4 w-4" />}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Manage doctors"
        description="Add doctors, update their profiles and schedules, or deactivate accounts."
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} onClick={() => doctors.refetch({ silent: false })}>
              Refresh
            </Button>
            <Button icon={UserPlus} onClick={() => form.show(null)}>
              Add doctor
            </Button>
          </>
        }
      />

      <Card padded={false}>
        <div className="grid gap-3 border-b border-line px-5 py-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <SearchInput value={query} onChange={setQuery} placeholder="Search by name, email or qualification" className="sm:col-span-2 lg:col-span-1" />
          <Select aria-label="Specialization" placeholder="All specializations" options={specializationOptions} value={specializationId} onChange={(event) => setSpecializationId(event.target.value)} />
          <Select
            aria-label="Account status"
            placeholder="Any status"
            options={[
              { value: 'ACTIVE', label: 'Active' },
              { value: 'INACTIVE', label: 'Inactive' },
            ]}
            value={accountStatus}
            onChange={(event) => setAccountStatus(event.target.value)}
          />
        </div>
        <DataTable
          caption="Doctors"
          columns={columns}
          rows={pagination.pageItems}
          rowKey={(row) => row.doctorId}
          loading={doctors.loading}
          error={doctors.error}
          onRetry={doctors.refetch}
          onRowClick={view.show}
          emptyIcon={Stethoscope}
          emptyTitle="No doctors found"
          emptyDescription={query || specializationId || accountStatus ? 'Try other filters.' : 'Add the first doctor to get started.'}
        />
        <div className="px-5 pb-5 sm:px-6">
          <Pagination {...pagination} onChange={pagination.setPage} />
        </div>
      </Card>

      <DoctorFormModal
        open={form.open}
        onClose={form.close}
        doctor={form.item}
        specializations={specializations.data?.specializations || []}
        onSaved={onSaved}
      />
      <SetupLinkModal data={setupLink} onClose={() => setSetupLink(null)} />
      <DoctorDetailsModal doctor={view.item} open={view.open} onClose={view.close} />
      <Modal
        open={schedule.open}
        onClose={schedule.close}
        size="xl"
        title={schedule.item ? `Schedule of ${schedule.item.fullName}` : ''}
        description="Changes apply to new bookings immediately."
      >
        {schedule.item ? <AvailabilityEditor doctorId={schedule.item.doctorId} /> : null}
      </Modal>
      <ConfirmDialog
        open={deactivate.open}
        onClose={deactivate.close}
        onConfirm={confirmDeactivate}
        loading={Boolean(deactivate.item && busyId === deactivate.item.doctorId)}
        title={deactivate.item ? `Deactivate ${deactivate.item.fullName}?` : ''}
        message="The doctor can no longer sign in, disappears from the public directory and all upcoming appointments are cancelled with a notification to each patient."
        confirmLabel="Deactivate doctor"
        cancelLabel="Keep active"
      >
        <Textarea label="Reason (shared with affected patients)" rows={2} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
      </ConfirmDialog>
    </>
  );
}
