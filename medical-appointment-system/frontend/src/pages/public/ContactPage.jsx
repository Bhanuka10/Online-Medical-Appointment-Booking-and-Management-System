import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { CircleCheck, Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, Input, Textarea } from '../../components/common';
import { supportApi } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { usePlatformSettings } from '../../hooks/usePlatformSettings';
import { applyFieldErrors, contactSchema } from '../../utils/validation';

/** Public contact page with the hospital details and a message form (SOAP: SubmitContactMessage). */
export default function ContactPage() {
  const settings = usePlatformSettings();
  const { user } = useAuth();
  const [reference, setReference] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(contactSchema),
    defaultValues: { fullName: user?.fullName || '', email: user?.email || '', subject: '', message: '' },
  });

  const submit = async (values) => {
    try {
      const response = await supportApi.sendContactMessage(values);
      setReference(response.reference);
      reset({ fullName: values.fullName, email: values.email, subject: '', message: '' });
      toast.success('Message sent', { description: 'Our team usually replies within one working day.' });
    } catch (fault) {
      if (!applyFieldErrors(fault, setError, Object.keys(contactSchema.shape))) toast.error(fault.message);
    }
  };

  const details = [
    { icon: MapPin, label: 'Address', value: settings.address },
    { icon: Phone, label: 'Phone', value: settings.contactPhone, href: `tel:${settings.contactPhone.replace(/\s+/g, '')}` },
    { icon: Mail, label: 'Email', value: settings.contactEmail, href: `mailto:${settings.contactEmail}` },
    { icon: Clock, label: 'Opening hours', value: settings.openingHours },
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-sky-50 via-white to-amber-50/60">
        <div className="pointer-events-none absolute inset-0 bg-[url('/images/lotus-pattern.svg')] bg-[length:120px_120px] opacity-[0.06]" aria-hidden="true" />
        <img src="/images/southern-coast.svg" alt="" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-44 w-full object-cover object-bottom select-none sm:h-60 lg:h-80" />
        <div className="container-page relative pt-14 pb-48 sm:pb-64 lg:pb-80">
          <p className="text-sm font-semibold tracking-wide text-secondary-700 uppercase">Contact</p>
          <h1 className="mt-2 text-3xl font-extrabold sm:text-5xl">We are here to help</h1>
          <p className="mt-3 max-w-2xl text-base text-muted">
            Questions about an appointment, your account or our services? Send us a message or reach the front desk
            directly. For medical emergencies, call 1990 or go to the nearest emergency unit.
          </p>
        </div>
      </section>

      <section className="container-page grid gap-8 py-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="space-y-4">
          {details.map(({ icon: Icon, label, value, href }, index) => (
            <motion.div
              key={label}
              className="flex items-start gap-4 rounded-2xl border border-line bg-white p-5 shadow-card"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: index * 0.05 }}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
                {href ? (
                  <a href={href} className="mt-1 block font-medium break-words text-ink hover:text-primary-700">
                    {value}
                  </a>
                ) : (
                  <p className="mt-1 font-medium break-words text-ink">{value}</p>
                )}
              </div>
            </motion.div>
          ))}
          <div className="rounded-2xl bg-red-50 p-5 text-sm text-red-800">
            <p className="font-semibold">Medical emergency?</p>
            <p className="mt-1">Do not use this form. Call the national ambulance service on 1990 immediately.</p>
          </div>
        </div>

        <Card>
          {reference ? (
            <div className="py-8 text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CircleCheck className="h-9 w-9" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-xl font-bold">Thank you for your message</h2>
              <p className="mt-1 text-sm text-muted">
                Your reference number is <span className="font-mono font-semibold text-ink">{reference}</span>.
              </p>
              <Button variant="outline" className="mt-6" onClick={() => setReference(null)}>
                Send another message
              </Button>
            </div>
          ) : (
            <>
              <h2 className="text-xl font-bold">Send us a message</h2>
              <p className="mt-1 text-sm text-muted">Fields marked with * are required.</p>
              <form onSubmit={handleSubmit(submit)} className="mt-6 grid gap-4 sm:grid-cols-2" noValidate>
                <Input label="Full name" required autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
                <Input
                  label="Email address"
                  type="email"
                  required
                  autoComplete="email"
                  error={errors.email?.message}
                  {...register('email')}
                />
                <Input
                  label="Subject"
                  required
                  wrapperClassName="sm:col-span-2"
                  error={errors.subject?.message}
                  {...register('subject')}
                />
                <Textarea
                  label="Message"
                  required
                  rows={6}
                  maxLength={2000}
                  wrapperClassName="sm:col-span-2"
                  hint="Please do not include detailed medical information."
                  error={errors.message?.message}
                  {...register('message')}
                />
                <div className="sm:col-span-2">
                  <Button type="submit" size="lg" loading={isSubmitting} icon={Send}>
                    Send message
                  </Button>
                </div>
              </form>
            </>
          )}
        </Card>
      </section>
    </>
  );
}
