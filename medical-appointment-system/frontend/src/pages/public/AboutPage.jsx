import { motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarCheck,
  HeartHandshake,
  Lock,
  Network,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
} from 'lucide-react';
import { Button } from '../../components/common';
import { supportApi } from '../../services/api';
import { usePlatformSettings } from '../../hooks/usePlatformSettings';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { formatNumber } from '../../utils/format';

const VALUES = [
  {
    icon: HeartHandshake,
    title: 'Patient first',
    text: 'Every feature starts with one question: does it make getting care simpler for the patient?',
  },
  {
    icon: ShieldCheck,
    title: 'Trust and privacy',
    text: 'Accounts are protected by Firebase Authentication and every request is checked on the server.',
  },
  {
    icon: CalendarCheck,
    title: 'Respect for time',
    text: 'Real-time availability and instant confirmations mean less waiting on the phone and in the lobby.',
  },
  {
    icon: Sparkles,
    title: 'Clinical excellence',
    text: 'Our doctors are experienced specialists across eight departments, from cardiology to paediatrics.',
  },
];

const PLATFORM = [
  {
    icon: Network,
    title: 'SOAP web services',
    text: 'Every booking, schedule change and report travels as a SOAP XML message described by a published WSDL contract.',
  },
  {
    icon: Lock,
    title: 'Secure by design',
    text: 'Short-lived Firebase ID tokens, role-based access control, rate limiting and server-side validation on every operation.',
  },
  {
    icon: CalendarCheck,
    title: 'No double bookings',
    text: 'Slots are reserved inside Firestore transactions, so two patients can never obtain the same appointment time.',
  },
];

const fade = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.35 },
};

/** Public "About us" page. Headline numbers come from GetPublicStatistics. */
export default function AboutPage() {
  const settings = usePlatformSettings();
  const stats = useSoapQuery(() => supportApi.publicStatistics(), []);
  const numbers = stats.data?.statistics;

  const figures = [
    { label: 'Specialist doctors', value: numbers?.totalDoctors, icon: Stethoscope },
    { label: 'Registered patients', value: numbers?.totalPatients, icon: Users },
    { label: 'Appointments managed', value: numbers?.totalAppointments, icon: CalendarCheck },
    { label: 'Medical specializations', value: numbers?.totalSpecializations, icon: Sparkles },
  ];

  return (
    <>
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-br from-primary-50 via-white to-secondary-50">
        <div className="pointer-events-none absolute inset-0 bg-[url('/images/lotus-pattern.svg')] bg-[length:120px_120px] opacity-[0.07]" aria-hidden="true" />
        <div className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-primary-200/50 blur-3xl" aria-hidden="true" />
        <img src="/images/tea-hills.svg" alt="" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full object-cover object-bottom select-none sm:h-52 lg:h-60" />
        <div className="container-page relative grid items-center gap-10 pt-14 pb-48 sm:pb-60 lg:grid-cols-2 lg:pt-20 lg:pb-64">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <p className="text-sm font-semibold tracking-wide text-secondary-700 uppercase">About us</p>
            <h1 className="mt-2 text-3xl leading-tight font-extrabold sm:text-5xl">
              Care that fits around <span className="text-primary-600">your life</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              {settings.hospitalName} brings patients, doctors and hospital administrators together on one platform.
              Find the right specialist, see real availability and book a visit in under a minute - day or night.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button to="/doctors" size="lg" iconRight={ArrowRight}>
                Meet our doctors
              </Button>
              <Button to="/contact" size="lg" variant="outline">
                Contact us
              </Button>
            </div>
          </motion.div>

          <motion.div
            className="grid grid-cols-2 gap-4"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.1 }}
          >
            {figures.map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-2xl border border-white bg-white/90 p-5 shadow-raised backdrop-blur sm:p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                {stats.loading ? (
                  <div className="skeleton mt-4 h-9 w-20" />
                ) : (
                  <p className="mt-4 font-display text-3xl font-extrabold text-ink">{value === undefined ? '-' : `${formatNumber(value)}+`}</p>
                )}
                <p className="mt-1 text-sm text-muted">{label}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="container-page py-16">
        <motion.div {...fade} className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold tracking-wide text-secondary-700 uppercase">Our mission</p>
          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">Making quality healthcare easy to reach</h2>
          <p className="mt-4 text-base leading-relaxed text-muted">
            Booking a doctor should not mean long phone queues or paper diaries. We give patients a clear view of who is
            available and when, give doctors full control over their schedule, and give administrators the insight they
            need to run a modern hospital.
          </p>
        </motion.div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map(({ icon: Icon, title, text }, index) => (
            <motion.div
              key={title}
              {...fade}
              transition={{ ...fade.transition, delay: index * 0.06 }}
              className="rounded-2xl border border-line bg-white p-6 shadow-card"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary-50 text-secondary-600">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 to-primary-900">
        <div className="pointer-events-none absolute inset-0 bg-[url('/images/medical-pattern.svg')] bg-[length:200px_200px] opacity-[0.07] invert" aria-hidden="true" />
        <div className="container-page relative py-16">
          <motion.div {...fade} className="max-w-2xl">
            <p className="text-sm font-semibold tracking-wide text-secondary-300 uppercase">The platform</p>
            <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Built on open, standard web services</h2>
            <p className="mt-4 text-base leading-relaxed text-slate-400">
              Behind the scenes, the website talks to the hospital system exclusively through SOAP web services - the
              same contract any other hospital system could integrate with.
            </p>
          </motion.div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {PLATFORM.map(({ icon: Icon, title, text }) => (
              <motion.div key={title} {...fade} className="rounded-2xl border border-slate-800 bg-slate-800/50 p-6">
                <Icon className="h-6 w-6 text-secondary-400" aria-hidden="true" />
                <h3 className="mt-4 text-base font-semibold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page py-16">
        <div className="relative flex flex-col items-start justify-between gap-6 overflow-hidden rounded-3xl bg-gradient-to-br from-primary-600 to-secondary-700 p-8 text-white sm:p-12 lg:flex-row lg:items-center">
          <img src="/images/sigiriya-landscape.svg" alt="" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-full w-full object-cover object-bottom opacity-80 select-none" />
          <div className="relative">
            <h2 className="text-2xl font-bold text-white sm:text-3xl">Ready to book your next visit?</h2>
            <p className="mt-2 text-primary-100">Create a free account and choose a time that suits you.</p>
          </div>
          <div className="relative flex flex-col gap-3 sm:flex-row">
            <Button to="/register" variant="white" size="lg">
              Create account
            </Button>
            <Button to="/doctors" size="lg" className="bg-primary-700 hover:bg-primary-800" iconRight={ArrowRight}>
              Find a doctor
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
