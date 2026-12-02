import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Calendar, Mail, Phone, Save, UserRound } from 'lucide-react';
import { toast } from 'sonner';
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
  Select,
  Skeleton,
  Textarea,
} from '../../components/common';
import { authApi, patientApi } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { GENDER_OPTIONS } from '../../utils/constants';
import { ageFrom, formatDate, formatDateTime, todayInZone } from '../../utils/format';
import { applyFieldErrors, patientProfileSchema } from '../../utils/validation';

const FIELDS = ['fullName', 'phone', 'dateOfBirth', 'gender', 'address'];

/** View and edit the patient's own record (SOAP: GetUserProfile, UpdatePatient). */
export default function PatientProfilePage() {
  const { refreshUser } = useAuth();
  const profile = useSoapQuery(() => authApi.getProfile(), []);
  const patient = profile.data?.patient;
  const account = profile.data?.user;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty, dirtyFields },
  } = useForm({
    resolver: zodResolver(patientProfileSchema),
    defaultValues: { fullName: '', phone: '', dateOfBirth: '', gender: '', address: '' },
  });

  useEffect(() => {
    if (patient) {
      reset({
        fullName: patient.fullName || '',
        phone: patient.phone || '',
        dateOfBirth: patient.dateOfBirth || '',
        gender: patient.gender || '',
        address: patient.address || '',
      });
    }
  }, [patient, reset]);

  const submit = async (values) => {
    // Send only what changed.
    const changes = Object.fromEntries(FIELDS.filter((field) => dirtyFields[field]).map((field) => [field, values[field]]));
    try {
      const response = await patientApi.update(patient.patientId, changes);
      profile.setData((current) => ({ ...current, patient: response.patient }));
      await refreshUser();
      toast.success('Profile updated');
    } catch (fault) {
      if (!applyFieldErrors(fault, setError, FIELDS)) toast.error(fault.message);
    }
  };

  if (profile.error) {
    return (
      <>
        <PageHeader title="My profile" />
        <Card>
          <ErrorState error={profile.error} onRetry={profile.refetch} title="Your profile could not be loaded" />
        </Card>
      </>
    );
  }

  const age = ageFrom(patient?.dateOfBirth);

  return (
    <>
      <PageHeader title="My profile" description="Keep your contact details up to date so the clinic can reach you." />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card className="h-fit">
          {profile.loading ? (
            <div className="flex flex-col items-center gap-3">
              <Skeleton className="h-24 w-24 rounded-full" />
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-28" />
            </div>
          ) : (
            <>
              <div className="flex flex-col items-center text-center">
                <Avatar name={patient.fullName} src={account?.profileImage} size="xl" />
                <h2 className="mt-4 text-lg font-bold">{patient.fullName}</h2>
                <p className="text-sm text-muted">Patient ID {patient.patientId}</p>
                <div className="mt-3">
                  <AccountBadge status={patient.accountStatus || 'ACTIVE'} />
                </div>
              </div>
              <dl className="mt-6 grid gap-4 border-t border-line pt-5">
                <DetailItem label="Email">{patient.email}</DetailItem>
                <DetailItem label="Age">{age !== null ? `${age} years` : '-'}</DetailItem>
                <DetailItem label="Total appointments">{patient.totalAppointments ?? 0}</DetailItem>
                <DetailItem label="Last appointment">{patient.lastAppointmentDate ? formatDate(patient.lastAppointmentDate) : '-'}</DetailItem>
                <DetailItem label="Member since">{formatDateTime(patient.createdAt).split(',')[0]}</DetailItem>
              </dl>
            </>
          )}
        </Card>

        <Card>
          <CardHeader title="Personal details" description="Your email address is your sign-in name and cannot be changed here." />
          {profile.loading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 6 }, (_, index) => (
                <Skeleton key={index} className="h-16" />
              ))}
            </div>
          ) : (
            <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2" noValidate>
              <Input label="Full name" icon={UserRound} required error={errors.fullName?.message} {...register('fullName')} />
              <Input label="Email address" icon={Mail} value={patient.email || ''} disabled readOnly />
              <Input label="Phone number" type="tel" icon={Phone} required error={errors.phone?.message} {...register('phone')} />
              <Input
                label="Date of birth"
                type="date"
                icon={Calendar}
                max={todayInZone()}
                required
                error={errors.dateOfBirth?.message}
                {...register('dateOfBirth')}
              />
              <Select label="Gender" options={GENDER_OPTIONS} placeholder="Select..." required error={errors.gender?.message} {...register('gender')} />
              <div className="hidden sm:block" />
              <Textarea label="Address" rows={3} required wrapperClassName="sm:col-span-2" error={errors.address?.message} {...register('address')} />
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
      </div>
    </>
  );
}
