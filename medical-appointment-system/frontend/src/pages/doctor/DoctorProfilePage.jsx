import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, Image, Phone, Save } from 'lucide-react';
import { toast } from 'sonner';
import { ChangePasswordCard } from '../../components/account/ChangePasswordCard';
import {
  AccountBadge,
  Avatar,
  Button,
  Card,
  CardHeader,
  DetailItem,
  ErrorState,
  Input,
  PageHeader,
  Skeleton,
  Textarea,
} from '../../components/common';
import { doctorApi } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { summarizeWorkingDays } from '../../utils/constants';
import { formatCurrency, formatTime } from '../../utils/format';
import { applyFieldErrors, fields } from '../../utils/validation';

/** The fields a doctor may change themself (UpdateDoctor enforces the same list). */
const schema = z.object({
  phone: fields.phone,
  qualifications: z.string().trim().min(2, 'Enter your qualifications').max(200, 'Keep it under 200 characters'),
  biography: z.string().trim().max(2000, 'Keep it under 2000 characters'),
  profileImage: z
    .string()
    .trim()
    .max(500, 'Image URL is too long')
    .refine((value) => value === '' || /^https?:\/\/\S+$/i.test(value), 'Enter an http(s) image URL or leave it empty'),
});
const EDITABLE = Object.keys(schema.shape);

/** Doctor's own profile (SOAP: GetDoctorById, UpdateDoctor). Name, specialization and fee are managed by the administration. */
export default function DoctorProfilePage() {
  const { user, refreshUser } = useAuth();
  const query = useSoapQuery(() => doctorApi.get(user.doctorId), [user.doctorId]);
  const doctor = query.data?.doctor;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting, isDirty, dirtyFields },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { phone: '', qualifications: '', biography: '', profileImage: '' } });

  useEffect(() => {
    if (doctor) {
      reset({
        phone: doctor.phone || '',
        qualifications: doctor.qualifications || '',
        biography: doctor.biography || '',
        profileImage: doctor.profileImage || '',
      });
    }
  }, [doctor, reset]);

  const submit = async (values) => {
    const changes = Object.fromEntries(EDITABLE.filter((field) => dirtyFields[field]).map((field) => [field, values[field]]));
    try {
      const response = await doctorApi.update(doctor.doctorId, changes);
      query.setData((current) => ({ ...current, doctor: response.doctor }));
      await refreshUser();
      toast.success('Profile updated', { description: 'Patients see the changes in the doctor directory.' });
    } catch (fault) {
      if (!applyFieldErrors(fault, setError, EDITABLE)) toast.error(fault.message);
    }
  };

  const imagePreview = watch('profileImage');

  if (query.error) {
    return (
      <>
        <PageHeader title="My profile" />
        <Card>
          <ErrorState error={query.error} onRetry={query.refetch} title="Your profile could not be loaded" />
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="My profile"
        description="This is how patients see you in the doctor directory."
        actions={
          <Button to={`/doctors/${user.doctorId}`} variant="outline" icon={Eye}>
            View public profile
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <Card>
            {query.loading ? (
              <div className="flex flex-col items-center gap-3">
                <Skeleton className="h-24 w-24 rounded-2xl" />
                <Skeleton className="h-5 w-40" />
              </div>
            ) : (
              <>
                <div className="flex flex-col items-center text-center">
                  <Avatar name={doctor.fullName} src={/^https?:\/\//.test(imagePreview) ? imagePreview : doctor.profileImage} size="xl" square />
                  <h2 className="mt-4 text-lg font-bold">{doctor.fullName}</h2>
                  <p className="text-sm font-medium text-primary-600">{doctor.specializationName}</p>
                  <div className="mt-3">
                    <AccountBadge status={doctor.accountStatus} />
                  </div>
                </div>
                <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5">
                  <DetailItem label="Doctor ID">{doctor.doctorId}</DetailItem>
                  <DetailItem label="Experience">{doctor.experience} years</DetailItem>
                  <DetailItem label="Consultation fee">{formatCurrency(doctor.consultationFee)}</DetailItem>
                  <DetailItem label="Slot length">{doctor.appointmentDuration ? `${doctor.appointmentDuration} min` : '-'}</DetailItem>
                  <DetailItem label="Working days" className="col-span-2">
                    {summarizeWorkingDays(doctor.workingDays)}
                    {doctor.workingHours ? `, ${formatTime(doctor.workingHours.startTime)} - ${formatTime(doctor.workingHours.endTime)}` : ''}
                  </DetailItem>
                  <DetailItem label="Email" className="col-span-2">
                    {doctor.email}
                  </DetailItem>
                </dl>
                <p className="mt-5 rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-muted">
                  Your name, specialization, experience and fee are managed by the hospital administration.
                </p>
              </>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Professional details" description="Keep your profile informative - it helps patients choose." />
            {query.loading ? (
              <Skeleton className="h-80" />
            ) : (
              <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2" noValidate>
                <Input label="Phone number" type="tel" icon={Phone} required error={errors.phone?.message} {...register('phone')} />
                <Input label="Profile image URL" icon={Image} placeholder="https://..." error={errors.profileImage?.message} {...register('profileImage')} />
                <Input
                  label="Qualifications"
                  required
                  wrapperClassName="sm:col-span-2"
                  placeholder="MBBS (Colombo), MD (Medicine)"
                  error={errors.qualifications?.message}
                  {...register('qualifications')}
                />
                <Textarea
                  label="Biography"
                  rows={6}
                  maxLength={2000}
                  wrapperClassName="sm:col-span-2"
                  hint="Your experience, areas of interest and approach to care."
                  error={errors.biography?.message}
                  {...register('biography')}
                />
                <div className="flex gap-2 sm:col-span-2">
                  <Button type="submit" icon={Save} loading={isSubmitting} disabled={!isDirty}>
                    Save changes
                  </Button>
                  <Button variant="ghost" onClick={() => reset()} disabled={!isDirty || isSubmitting}>
                    Discard
                  </Button>
                </div>
              </form>
            )}
          </Card>
          <ChangePasswordCard />
        </div>
      </div>
    </>
  );
}
