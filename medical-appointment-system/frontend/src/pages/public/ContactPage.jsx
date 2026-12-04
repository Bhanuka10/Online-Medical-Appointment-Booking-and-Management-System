import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { ArrowUpRight, CircleCheck, Clock, Mail, MapPin, Phone, Send, ShieldCheck } from 'lucide-react';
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
    {
      icon: MapPin,
      label: 'Visit us',
      value: settings.address,
      description: 'Find us at our Colombo clinic.',
      href: `https://maps.google.com/?q=${encodeURIComponent(settings.address)}`,
      color: 'bg-primary-50 text-primary-700 ring-primary-100',
    },
    {
      icon: Phone,
      label: 'Call our team',
      value: settings.contactPhone,
      description: 'Speak with our front desk.',
      href: `tel:${settings.contactPhone.replace(/\s+/g, '')}`,
      color: 'bg-secondary-50 text-secondary-700 ring-secondary-100',
    },
    {
      icon: Mail,
      label: 'Email us',
      value: settings.contactEmail,
      description: 'We usually reply within one working day.',
      href: `mailto:${settings.contactEmail}`,
      color: 'bg-violet-50 text-violet-700 ring-violet-100',
    },
    {
      icon: Clock,
      label: 'Opening hours',
      value: settings.openingHours,
      description: 'Our team is available during these hours.',
      color: 'bg-amber-50 text-amber-700 ring-amber-100',
    },
  ];

  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-line bg-gradient-to-br from-primary-50 via-white to-secondary-50">
        <div className="pointer-events-none absolute -top-32 right-0 z-0 h-80 w-80 rounded-full bg-primary-200/40 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute top-12 -left-40 z-0 h-72 w-72 rounded-full bg-secondary-200/40 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-28 bg-gradient-to-t from-white/80 to-transparent sm:h-36" aria-hidden="true" />
        <img
          src="/images/colombo-skyline.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-20 w-full object-cover object-bottom opacity-45 select-none sm:h-24"
        />

        <div className="container-page relative z-10 grid gap-10 pt-12 pb-32 sm:pt-16 sm:pb-36 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)] lg:items-center lg:gap-16 lg:pt-20 lg:pb-40">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-primary-100 bg-white/80 px-3.5 py-1.5 text-sm font-semibold text-primary-800 shadow-sm backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-secondary-500" aria-hidden="true" />
              Contact MediBook
            </span>
            <h1 className="mt-5 max-w-[13ch] text-4xl leading-[1.08] font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Let&apos;s make your next step <span className="text-primary-700">easier.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              Our care team is here for questions about appointments, your account, or our services. Choose the way that
              works best for you.
            </p>
            <div className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-slate-700">
              <ShieldCheck className="h-5 w-5 text-secondary-700" aria-hidden="true" />
              Your message is handled with care and privacy.
            </div>
          </motion.div>

          <motion.div
            className="relative rounded-3xl border border-white/80 bg-white/90 p-6 shadow-raised backdrop-blur sm:p-7"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
          >
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-600 to-secondary-600 text-white shadow-lg shadow-primary-700/20">
                <Mail className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold tracking-wide text-secondary-700 uppercase">We&apos;re listening</p>
                <h2 className="mt-1 text-xl font-bold">A real team, ready to help</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Send us a note and we&apos;ll get back to you within one working day.
                </p>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-3.5">
              <div>
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">Front desk</p>
                <a
                  href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
                  className="mt-1 inline-block font-semibold text-ink transition-colors hover:text-primary-700"
                >
                  {settings.contactPhone}
                </a>
              </div>
              <a
                href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
                aria-label={`Call the front desk at ${settings.contactPhone}`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary-700 shadow-sm ring-1 ring-line transition hover:bg-primary-50"
              >
                <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      <section
        className="container-page grid gap-8 py-10 sm:py-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10"
        aria-label="Contact details and message form"
      >
        <div className="space-y-6">
          <div>
            <p className="text-sm font-semibold tracking-wide text-secondary-700 uppercase">Get in touch</p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">We&apos;re easy to reach</h2>
            <p className="mt-2 max-w-xl leading-relaxed text-muted">
              Contact us directly or use the form and we&apos;ll point you in the right direction.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {details.map(({ icon: Icon, label, value, description, href, color }, index) => (
              <motion.div
                key={label}
                className="flex min-w-0 items-start gap-4 rounded-2xl border border-line bg-white p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-raised sm:p-5"
                initial={{ opacity: 0, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-30px' }}
                transition={{ duration: 0.25, delay: index * 0.04 }}
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${color}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
                  {href ? (
                    <a
                      href={href}
                      target={label === 'Visit us' ? '_blank' : undefined}
                      rel={label === 'Visit us' ? 'noreferrer' : undefined}
                      className="mt-1 inline-flex max-w-full items-start gap-1 font-semibold break-words text-ink transition-colors hover:text-primary-700"
                    >
                      <span className="min-w-0">{value}</span>
                      {label === 'Visit us' ? <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : null}
                    </a>
                  ) : (
                    <p className="mt-1 font-semibold break-words text-ink">{value}</p>
                  )}
                  <p className="mt-1 text-sm leading-snug text-muted">{description}</p>
                </div>
              </motion.div>
            ))}
          </div>

          <div className="rounded-2xl border border-red-200 bg-white p-5 shadow-card sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700 ring-1 ring-red-100 ring-inset">
                <Phone className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-bold text-red-950">Medical emergency?</h3>
                <p className="mt-1 text-sm leading-relaxed text-red-900">
                  This form is not monitored for emergencies. Call the national ambulance service immediately.
                </p>
                <a
                  href="tel:1990"
                  className="mt-4 inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl border-2 border-red-700 bg-white px-5 py-3 text-base font-bold text-red-800 shadow-md shadow-red-900/10 transition-all hover:-translate-y-0.5 hover:bg-red-700 hover:text-white hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                >
                  <Phone className="h-5 w-5" aria-hidden="true" />
                  Call 1990
                  <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>

        <Card padded={false} className="h-fit overflow-hidden border-slate-200 shadow-raised">
          <div className="bg-gradient-to-r from-primary-700 to-secondary-700 px-5 py-6 text-white sm:px-7">
            <p className="text-sm font-semibold tracking-wide text-white/80 uppercase">Send a message</p>
            <h2 className="mt-1 text-2xl font-bold text-white">How can we help?</h2>
            <p className="mt-1 text-sm text-white/85">Tell us a little about what you need and our team will be in touch.</p>
          </div>

          <div className="p-5 sm:p-7">
            {reference ? (
              <div className="py-8 text-center">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100">
                  <CircleCheck className="h-9 w-9" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-xl font-bold">Thank you for reaching out</h3>
                <p className="mx-auto mt-2 max-w-md leading-relaxed text-muted">
                  Your message is safely with our team. Keep this reference number for your records:
                </p>
                <p className="mt-3 inline-flex rounded-lg bg-slate-50 px-3 py-2 font-mono text-sm font-semibold text-ink ring-1 ring-inset ring-line">
                  {reference}
                </p>
                <div>
                  <Button variant="outline" className="mt-6" onClick={() => setReference(null)}>
                    Send another message
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <p className="text-sm text-muted">
                  Fields marked with <span className="font-semibold text-red-600">*</span> are required.
                </p>
                <form onSubmit={handleSubmit(submit)} className="mt-5 grid gap-4 sm:grid-cols-2" noValidate>
                  <Input
                    label="Full name"
                    required
                    autoComplete="name"
                    placeholder="e.g. Jane Smith"
                    error={errors.fullName?.message}
                    {...register('fullName')}
                  />
                  <Input
                    label="Email address"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    error={errors.email?.message}
                    {...register('email')}
                  />
                  <Input
                    label="Subject"
                    required
                    wrapperClassName="sm:col-span-2"
                    placeholder="What can we help you with?"
                    error={errors.subject?.message}
                    {...register('subject')}
                  />
                  <Textarea
                    label="Message"
                    required
                    rows={6}
                    maxLength={2000}
                    wrapperClassName="sm:col-span-2"
                    placeholder="Share a few details so our team can point you in the right direction."
                    hint="Please do not include detailed medical information."
                    error={errors.message?.message}
                    {...register('message')}
                  />
                  <div className="flex flex-col gap-4 border-t border-line pt-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="flex items-center gap-2 text-sm text-muted">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-secondary-700" aria-hidden="true" />
                      Your details stay private.
                    </p>
                    <Button type="submit" size="lg" loading={isSubmitting} icon={Send}>
                      Send message
                    </Button>
                  </div>
                </form>
              </>
            )}
          </div>
        </Card>
      </section>
    </>
  );
}
