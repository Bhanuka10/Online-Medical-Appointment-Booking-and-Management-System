import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, Clock, Mail, MapPin, Phone, Save } from 'lucide-react';
import { toast } from 'sonner';
import { ChangePasswordCard } from '../../components/account/ChangePasswordCard';
import { Button, Card, CardHeader, Checkbox, ErrorState, Input, PageHeader, Skeleton, Textarea } from '../../components/common';
import { adminApi } from '../../services/api';
import { setPlatformSettings } from '../../hooks/usePlatformSettings';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { formatDateTime } from '../../utils/format';
import { applyFieldErrors, fields } from '../../utils/validation';

const schema = z.object({
  hospitalName: z.string().trim().min(2, 'Enter the hospital name').max(80, 'Keep it under 80 characters'),
  tagline: z.string().trim().max(120, 'Keep it under 120 characters'),
  contactEmail: fields.email,
  contactPhone: fields.phone,
  address: z.string().trim().min(5, 'Enter the address').max(200, 'Address is too long'),
  openingHours: z.string().trim().min(3, 'Enter the opening hours').max(200, 'Keep it under 200 characters'),
  maxAdvanceBookingDays: z.number({ error: 'Enter a number of days' }).int('Use whole days').min(1, 'At least 1 day').max(365, 'At most 365 days'),
  minLeadTimeMinutes: z.number({ error: 'Enter a number of minutes' }).int('Use whole minutes').min(0, 'Cannot be negative').max(2880, 'At most 2880 minutes (2 days)'),
  allowPatientRegistration: z.boolean(),
});
const FIELDS = Object.keys(schema.shape);

/** Platform settings (SOAP: GetPlatformSettings, UpdatePlatformSettings) and the administrator's password. */
export default function AdminSettingsPage() {
  const query = useSoapQuery(() => adminApi.settings(), []);
  const settings = query.data?.settings;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty, dirtyFields },
  } = useForm({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (settings) reset({ ...Object.fromEntries(FIELDS.map((field) => [field, settings[field]])), tagline: settings.tagline || '' });
  }, [settings, reset]);

  const submit = async (values) => {
    const changes = Object.fromEntries(FIELDS.filter((field) => dirtyFields[field]).map((field) => [field, values[field]]));
    try {
      const response = await adminApi.updateSettings(changes);
      query.setData({ settings: response.settings });
      setPlatformSettings(response.settings);
      toast.success('Settings saved', { description: 'The public website now shows the new details.' });
    } catch (fault) {
      if (!applyFieldErrors(fault, setError, FIELDS)) toast.error(fault.message);
    }
  };

  return (
    <>
      <PageHeader title="Settings" description="Hospital details shown on the website and the rules applied to every booking." />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader
            title="Platform settings"
            description={settings?.updatedAt ? `Last updated ${formatDateTime(settings.updatedAt)}` : 'Hospital information and booking rules'}
          />
          {query.loading ? (
            <Skeleton className="h-[28rem]" />
          ) : query.error ? (
            <ErrorState error={query.error} onRetry={query.refetch} title="Settings could not be loaded" />
          ) : (
            <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2" noValidate>
              <h3 className="text-sm font-semibold text-slate-700 sm:col-span-2">Hospital information</h3>
              <Input label="Hospital name" icon={Building2} required error={errors.hospitalName?.message} {...register('hospitalName')} />
              <Input label="Tagline" error={errors.tagline?.message} {...register('tagline')} />
              <Input label="Contact email" type="email" icon={Mail} required error={errors.contactEmail?.message} {...register('contactEmail')} />
              <Input label="Contact phone" type="tel" icon={Phone} required error={errors.contactPhone?.message} {...register('contactPhone')} />
              <Input label="Address" icon={MapPin} required wrapperClassName="sm:col-span-2" error={errors.address?.message} {...register('address')} />
              <Textarea label="Opening hours" rows={2} required wrapperClassName="sm:col-span-2" error={errors.openingHours?.message} {...register('openingHours')} />

              <h3 className="mt-2 text-sm font-semibold text-slate-700 sm:col-span-2">Booking rules</h3>
              <Input
                label="Booking window (days)"
                type="number"
                min={1}
                max={365}
                icon={Clock}
                required
                hint="How far ahead patients can book."
                error={errors.maxAdvanceBookingDays?.message}
                {...register('maxAdvanceBookingDays', { valueAsNumber: true })}
              />
              <Input
                label="Minimum notice (minutes)"
                type="number"
                min={0}
                max={2880}
                icon={Clock}
                required
                hint="Slots starting sooner than this cannot be booked."
                error={errors.minLeadTimeMinutes?.message}
                {...register('minLeadTimeMinutes', { valueAsNumber: true })}
              />
              <Checkbox
                className="sm:col-span-2"
                label="Allow new patients to register on the website"
                error={errors.allowPatientRegistration?.message}
                {...register('allowPatientRegistration')}
              />
              <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-muted sm:col-span-2">
                Timezone: <span className="font-semibold text-ink">{settings?.timezone}</span> - set on the server (APP_TIMEZONE). All dates and times
                are stored in UTC and shown in this timezone.
              </div>
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" icon={Save} loading={isSubmitting} disabled={!isDirty}>
                  Save settings
                </Button>
                <Button variant="ghost" onClick={() => reset()} disabled={!isDirty || isSubmitting}>
                  Discard
                </Button>
              </div>
            </form>
          )}
        </Card>
        <div>
          <ChangePasswordCard />
        </div>
      </div>
    </>
  );
}
