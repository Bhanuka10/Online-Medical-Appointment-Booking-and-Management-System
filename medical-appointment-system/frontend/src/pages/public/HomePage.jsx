import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Ambulance,
  ArrowRight,
  BellRing,
  CalendarCheck,
  CalendarClock,
  ChevronDown,
  Clock,
  HeartHandshake,
  Languages,
  MapPin,
  Quote,
  Search,
  ShieldCheck,
  Smartphone,
  Star,
  Stethoscope,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { DoctorCard } from '../../components/doctors/DoctorCard';
import { SpecializationIcon } from '../../components/doctors/SpecializationIcon';
import { Avatar, Badge, Button, ErrorState, Skeleton, SkeletonCards } from '../../components/common';
import { doctorApi, supportApi } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { usePlatformSettings } from '../../hooks/usePlatformSettings';
import { ROLE_HOME } from '../../utils/constants';
import { cn, formatNumber } from '../../utils/format';

const reveal = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-80px' },
  transition: { duration: 0.45, ease: 'easeOut' },
};

function SectionHeading({ eyebrow, title, description, align = 'center' }) {
  return (
    <motion.div className={cn('max-w-2xl', align === 'center' && 'mx-auto text-center')} {...reveal}>
      {eyebrow ? <p className="text-sm font-semibold tracking-wide text-secondary-700 uppercase">{eyebrow}</p> : null}
      <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl lg:text-[2.75rem]">{title}</h2>
      {description ? <p className="mt-4 text-lg leading-relaxed text-slate-600">{description}</p> : null}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

function Hero() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const search = (event) => {
    event.preventDefault();
    navigate(query.trim() ? `/doctors?q=${encodeURIComponent(query.trim())}` : '/doctors');
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-primary-50 via-white to-secondary-50">
      {/* Decorative layers: lotus pattern, soft colour glows and the Colombo skyline. */}
      <div className="absolute inset-0 bg-[url('/images/lotus-pattern.svg')] bg-[length:120px_120px] opacity-[0.07]" aria-hidden="true" />
      <div className="absolute -top-40 -right-32 h-[30rem] w-[30rem] rounded-full bg-primary-200/50 blur-3xl" aria-hidden="true" />
      <div className="absolute top-32 -left-40 h-[26rem] w-[26rem] rounded-full bg-secondary-200/50 blur-3xl" aria-hidden="true" />
      <div className="absolute top-10 left-1/2 h-72 w-72 rounded-full bg-fuchsia-100/60 blur-3xl" aria-hidden="true" />
      <img
        src="/images/colombo-skyline.svg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 w-full object-cover object-bottom select-none sm:h-56 lg:h-64"
      />

      <div className="container-page relative grid items-center gap-12 pt-12 pb-52 sm:pb-64 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:pt-20 lg:pb-72">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-secondary-200 bg-white/80 px-4 py-1.5 text-sm font-semibold text-secondary-800 shadow-sm backdrop-blur">
              <span lang="si">ආයුබෝවන්</span>
              <span className="text-secondary-300" aria-hidden="true">•</span>
              <span lang="ta">வணக்கம்</span>
              <span className="text-secondary-300" aria-hidden="true">•</span>
              <span>Welcome</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-600/10 px-3 py-1.5 text-sm font-semibold text-primary-800">
              <MapPin className="h-4 w-4" aria-hidden="true" /> Serving patients across Sri Lanka
            </span>
          </div>
          <h1 className="mt-6 text-[2.75rem] leading-[1.05] font-extrabold tracking-tight sm:text-6xl lg:text-7xl">
            Your Health, Your Time,{' '}
            <span className="bg-gradient-to-r from-primary-600 via-violet-600 to-secondary-600 bg-clip-text text-transparent">Your Care.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-700 sm:text-xl">
            Find the right specialist in Colombo and beyond, see real-time availability and book your appointment in under
            a minute - no phone queues, no waiting.
          </p>

          <form onSubmit={search} className="mt-8 flex max-w-xl flex-col gap-2 rounded-2xl border border-line bg-white p-2 shadow-raised sm:flex-row" role="search">
            <label className="relative flex-1">
              <span className="sr-only">Search doctors or specializations</span>
              <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search doctors or specializations"
                className="h-13 w-full rounded-xl bg-transparent pr-3 pl-12 text-lg text-ink placeholder:text-slate-400 focus:outline-none"
              />
            </label>
            <Button type="submit" size="lg" icon={Search} className="h-13 px-7 text-base">
              Search
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              to={user?.role === 'patient' ? '/patient/book' : user ? ROLE_HOME[user.role] : '/register'}
              size="lg"
              icon={CalendarCheck}
              className="h-13 px-7 text-base shadow-lg shadow-primary-600/25"
            >
              {user?.role === 'patient' ? 'Book an appointment' : user ? 'Open my dashboard' : 'Book an appointment'}
            </Button>
            <Button to="/doctors" size="lg" variant="outline" iconRight={ArrowRight} className="h-13 bg-white/80 px-7 text-base">
              Explore doctors
            </Button>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-base font-medium text-slate-700">
            {['No booking fees', 'Real-time availability', 'Fees in LKR, pay at the hospital'].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-secondary-600" aria-hidden="true" /> {item}
              </li>
            ))}
          </ul>
        </motion.div>

        {/* Illustrative preview of a booking - decorative only. */}
        <motion.div
          className="relative mx-auto hidden w-full max-w-md lg:block"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          aria-hidden="true"
        >
          <div className="absolute -inset-4 rotate-3 rounded-[2rem] bg-gradient-to-br from-primary-500/20 to-secondary-500/20" />
          <div className="relative rounded-3xl border border-white bg-white/95 p-7 shadow-overlay backdrop-blur">
            <div className="flex items-center gap-4">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 text-white shadow-lg shadow-primary-600/30">
                <Stethoscope className="h-8 w-8" />
              </span>
              <div>
                <p className="font-display text-lg font-bold">Dr. Anjali Fernando</p>
                <p className="text-base text-muted">Cardiology · LKR 3,500</p>
              </div>
            </div>
            <div className="mt-6 grid grid-cols-4 gap-2">
              {['Mon', 'Tue', 'Wed', 'Thu'].map((day, index) => (
                <div key={day} className={cn('rounded-xl border py-3 text-center', index === 1 ? 'border-primary-600 bg-primary-600 text-white shadow-md shadow-primary-600/30' : 'border-line text-slate-700')}>
                  <p className="text-xs font-semibold uppercase">{day}</p>
                  <p className="font-display text-xl font-bold">{12 + index}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {['9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM'].map((time, index) => (
                <div
                  key={time}
                  className={cn(
                    'rounded-lg border py-2.5 text-center text-sm font-semibold',
                    index === 2 ? 'border-primary-600 bg-primary-50 text-primary-700 ring-2 ring-primary-200' : index === 4 ? 'border-line bg-slate-50 text-slate-400 line-through' : 'border-line text-slate-700',
                  )}
                >
                  {time}
                </div>
              ))}
            </div>
            <div className="mt-5 flex h-12 items-center justify-center rounded-xl bg-primary-600 text-base font-semibold text-white">Confirm booking</div>
          </div>
          <motion.div
            className="absolute -bottom-8 -left-12 flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 shadow-raised"
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CalendarCheck className="h-6 w-6" />
            </span>
            <div>
              <p className="text-base font-semibold">Appointment confirmed</p>
              <p className="text-sm text-muted">You are notified instantly</p>
            </div>
          </motion.div>
          <motion.div
            className="absolute -top-6 -right-8 flex items-center gap-2 rounded-2xl border border-line bg-white px-4 py-3 shadow-raised"
            animate={{ y: [0, 6, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Clock className="h-5 w-5 text-secondary-600" />
            <p className="text-base font-semibold">Under 1 minute</p>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Statistics                                                          */
/* ------------------------------------------------------------------ */

function Statistics() {
  const { data, loading, error } = useSoapQuery(() => supportApi.publicStatistics(), []);
  const statistics = data?.statistics;
  const items = [
    { label: 'Specialist doctors', value: statistics?.totalDoctors, icon: Stethoscope },
    { label: 'Registered patients', value: statistics?.totalPatients, icon: Users },
    { label: 'Appointments booked', value: statistics?.totalAppointments, icon: CalendarCheck },
    { label: 'Medical specializations', value: statistics?.totalSpecializations, icon: HeartHandshake },
  ];
  if (error) return null; // The landing page stays useful without the counters.

  return (
    <section className="container-page relative z-10 -mt-16 sm:-mt-20" aria-label="MediBook in numbers">
      <motion.dl className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-line bg-line shadow-overlay lg:grid-cols-4" {...reveal}>
        {items.map(({ label, value, icon: Icon }) => (
          <div key={label} className="flex items-center gap-4 bg-white p-5 sm:p-7">
            <span className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-50 to-secondary-50 text-primary-600 sm:flex">
              <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <dd className="font-display text-3xl font-extrabold text-ink sm:text-4xl">{loading ? <Skeleton className="h-9 w-16" /> : formatNumber(value)}</dd>
              <dt className="mt-1 text-base font-medium text-slate-600">{label}</dt>
            </div>
          </div>
        ))}
      </motion.dl>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Specializations                                                     */
/* ------------------------------------------------------------------ */

function Specializations() {
  const { data, loading, error, refetch } = useSoapQuery(() => supportApi.specializations(), []);
  const list = data?.specializations || [];

  return (
    <section className="container-page py-20" id="specializations">
      <SectionHeading
        eyebrow="Specializations"
        title="Care for every need"
        description="Browse by medical specialization and find a doctor with the right expertise."
      />
      <div className="mt-10">
        {loading ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
              <Skeleton key={index} className="h-36 rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} title="The specializations could not be loaded" />
        ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {list.map((item, index) => (
              <motion.div key={item.specializationId} {...reveal} transition={{ duration: 0.4, delay: (index % 4) * 0.05 }}>
                <Link
                  to={`/doctors?specialization=${item.specializationId}`}
                  className="group flex h-full flex-col rounded-2xl border border-line bg-white p-5 shadow-card transition-all hover:-translate-y-1 hover:border-primary-200 hover:shadow-raised"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-600 transition-colors group-hover:bg-primary-600 group-hover:text-white">
                    <SpecializationIcon name={item.icon} className="h-6 w-6" />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold">{item.name}</h3>
                  <p className="mt-1.5 line-clamp-2 text-base leading-relaxed text-slate-600">{item.description}</p>
                  <p className="mt-auto pt-4 text-sm font-semibold text-primary-700">
                    {item.doctorCount ?? 0} doctor{item.doctorCount === 1 ? '' : 's'}
                    <ArrowRight className="ml-1 inline h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </p>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Featured doctors                                                    */
/* ------------------------------------------------------------------ */

function FeaturedDoctors() {
  const { data, loading, error, refetch } = useSoapQuery(() => doctorApi.list(), []);
  // The most experienced doctors lead the page.
  const featured = [...(data?.doctors || [])].sort((a, b) => b.experience - a.experience).slice(0, 3);

  return (
    <section className="border-y border-line bg-white py-20" id="featured-doctors">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading align="left" eyebrow="Featured doctors" title="Meet our specialists" description="Experienced, verified doctors ready to see you." />
          <Button to="/doctors" variant="outline" iconRight={ArrowRight}>
            View all doctors
          </Button>
        </div>
        <div className="mt-10">
          {loading ? (
            <SkeletonCards count={3} />
          ) : error ? (
            <ErrorState error={error} onRetry={refetch} title="The doctors could not be loaded" />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {featured.map((doctor) => (
                <DoctorCard key={doctor.doctorId} doctor={doctor} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* How it works                                                        */
/* ------------------------------------------------------------------ */

const STEPS = [
  { icon: UserPlus, title: 'Create your account', text: 'Register as a patient in a minute with your basic details.' },
  { icon: Search, title: 'Find your doctor', text: 'Search by name or specialization and compare experience and fees.' },
  { icon: CalendarClock, title: 'Pick a time slot', text: 'See live availability and choose the date and time that suit you.' },
  { icon: BellRing, title: 'Get confirmed', text: 'Your doctor confirms the request and you are notified immediately.' },
];

function HowItWorks() {
  return (
    <section className="container-page py-20" id="how-it-works">
      <SectionHeading eyebrow="How it works" title="Book in four simple steps" description="From sign-up to a confirmed appointment without a single phone call." />
      <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(({ icon: Icon, title, text }, index) => (
          <motion.li key={title} className="relative rounded-2xl border border-line bg-white p-6 shadow-card" {...reveal} transition={{ duration: 0.4, delay: index * 0.08 }}>
            <span className="absolute top-5 right-5 font-display text-4xl font-extrabold text-slate-100" aria-hidden="true">
              {index + 1}
            </span>
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary-50 text-secondary-700">
              <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="mt-5 text-lg font-semibold">
              <span className="sr-only">Step {index + 1}: </span>
              {title}
            </h3>
            <p className="mt-2 text-base leading-relaxed text-slate-600">{text}</p>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Care across Sri Lanka                                               */
/* ------------------------------------------------------------------ */

const CITIES = ['Colombo', 'Kandy', 'Galle', 'Jaffna', 'Kurunegala', 'Negombo', 'Matara', 'Anuradhapura', 'Batticaloa', 'Ratnapura'];

const LOCAL_POINTS = [
  { icon: Clock, title: 'Sri Lanka time, always', text: 'Every slot is shown and checked in Sri Lanka Standard Time (UTC+05:30).' },
  { icon: Wallet, title: 'Clear fees in rupees', text: 'Consultation fees are listed in LKR on each profile and paid at the hospital.' },
  { icon: Languages, title: 'Care that speaks your language', text: 'A friendly experience for Sinhala, Tamil and English speaking patients.' },
];

function SriLankaSection() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white to-secondary-50/60 py-20" id="sri-lanka">
      <div className="absolute inset-0 bg-[url('/images/lotus-pattern.svg')] bg-[length:120px_120px] opacity-[0.05]" aria-hidden="true" />
      <div className="container-page relative grid items-center gap-12 lg:grid-cols-2">
        <motion.div {...reveal}>
          <p className="text-sm font-semibold tracking-wide text-secondary-700 uppercase">Made for Sri Lanka</p>
          <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl lg:text-5xl">Trusted care, from Jaffna to Matara</h2>
          <p className="mt-4 text-lg leading-relaxed text-slate-600">
            Patients from every province book with MediBook. Find a specialist, choose a time that suits you and arrive at
            the hospital knowing your appointment is confirmed.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2" aria-label="Cities our patients come from">
            {CITIES.map((city) => (
              <li key={city} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 shadow-sm">
                <MapPin className="h-3.5 w-3.5 text-secondary-600" aria-hidden="true" /> {city}
              </li>
            ))}
          </ul>
          <div className="mt-8 space-y-5">
            {LOCAL_POINTS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-secondary-100 text-secondary-700">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="mt-1 text-base leading-relaxed text-slate-600">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div className="relative" {...reveal} transition={{ duration: 0.5, delay: 0.1 }}>
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-secondary-600 via-teal-700 to-primary-800 p-8 text-white shadow-overlay sm:p-10">
            <img src="/images/sigiriya-landscape.svg" alt="" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-72 w-full object-cover object-bottom select-none sm:h-80" />
            <div className="relative">
              <p className="text-sm font-semibold tracking-wide text-secondary-100 uppercase">Your health, our priority</p>
              <p className="mt-3 font-display text-3xl leading-tight font-extrabold sm:text-4xl">
                <span lang="si">සුව දිවියක්</span> for every family
              </p>
              <p className="mt-3 max-w-sm text-base text-secondary-50/90">
                Specialists in cardiology, paediatrics, neurology and more - all bookable online, any time of day.
              </p>
              <div className="mt-8 grid max-w-sm grid-cols-2 gap-3 pb-56 sm:pb-64">
                {[
                  ['24/7', 'Online booking'],
                  ['8', 'Specializations'],
                  ['60 days', 'Book ahead'],
                  ['LKR', 'Transparent fees'],
                ].map(([value, label]) => (
                  <div key={label} className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/20 backdrop-blur">
                    <p className="font-display text-2xl font-extrabold">{value}</p>
                    <p className="text-sm text-secondary-50/90">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="absolute -bottom-6 left-6 flex items-center gap-3 rounded-2xl border border-red-100 bg-white px-5 py-4 shadow-raised sm:left-10">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Ambulance className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <p className="text-base font-bold text-ink">Medical emergency?</p>
              <p className="text-sm text-slate-600">
                Call <a href="tel:1990" className="font-bold text-red-600 hover:underline">1990</a> - Suwa Seriya free ambulance
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Why choose us                                                       */
/* ------------------------------------------------------------------ */

const REASONS = [
  { icon: CalendarCheck, title: 'Real-time availability', text: 'Slots come straight from each doctor\'s schedule, so a time you see is a time you can book.' },
  { icon: ShieldCheck, title: 'No double bookings', text: 'Every booking is checked and reserved on the server, so two people can never get the same slot.' },
  { icon: BellRing, title: 'Always informed', text: 'Confirmations, changes and cancellations reach you as notifications the moment they happen.' },
  { icon: Clock, title: 'Manage on your terms', text: 'Reschedule or cancel an upcoming appointment yourself, any time of day.' },
  { icon: Stethoscope, title: 'Verified doctors', text: 'Doctor accounts are created by the hospital administration only.' },
  { icon: Smartphone, title: 'Works on every device', text: 'Book from your phone, tablet or computer with the same simple experience.' },
];

function WhyChooseUs() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900 to-primary-900 py-20 text-white" id="why-choose-us">
      <div className="absolute inset-0 bg-[url('/images/lotus-pattern.svg')] bg-[length:140px_140px] opacity-[0.08] invert" aria-hidden="true" />
      <div className="absolute -top-32 right-0 h-96 w-96 rounded-full bg-primary-600/20 blur-3xl" aria-hidden="true" />
      <div className="container-page relative">
        <motion.div className="mx-auto max-w-2xl text-center" {...reveal}>
          <p className="text-sm font-semibold tracking-wide text-secondary-300 uppercase">Why choose us</p>
          <h2 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">Healthcare booking that respects your time</h2>
          <p className="mt-4 text-lg leading-relaxed text-slate-300">Built for patients, doctors and hospital staff alike.</p>
        </motion.div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {REASONS.map(({ icon: Icon, title, text }, index) => (
            <motion.div key={title} className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur transition-colors hover:bg-white/10" {...reveal} transition={{ duration: 0.4, delay: (index % 3) * 0.08 }}>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-600 text-white">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-semibold text-white">{title}</h3>
              <p className="mt-2 text-base leading-relaxed text-slate-300">{text}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Testimonials                                                        */
/* ------------------------------------------------------------------ */

// Illustrative quotes for the demonstration - not real people.
const TESTIMONIALS = [
  { name: 'Sanduni W.', role: 'Patient, Colombo', text: 'I booked a cardiology appointment during my lunch break. The confirmation arrived before I finished my tea.' },
  { name: 'Ruwan J.', role: 'Patient, Kandy', text: 'Seeing the free slots for the whole week made it easy to pick a time around my work schedule.' },
  { name: 'Fathima R.', role: 'Parent, Galle', text: 'Rescheduling my son\'s paediatric visit took two taps. No phone queues, no confusion.' },
];

function Testimonials() {
  return (
    <section className="container-page py-20" id="testimonials">
      <SectionHeading eyebrow="Testimonials" title="What patients say" description="Illustrative feedback for this demonstration project." />
      <div className="mt-12 grid gap-5 lg:grid-cols-3">
        {TESTIMONIALS.map(({ name, role, text }, index) => (
          <motion.figure key={name} className="flex flex-col rounded-2xl border border-line bg-white p-6 shadow-card" {...reveal} transition={{ duration: 0.4, delay: index * 0.08 }}>
            <Quote className="h-8 w-8 text-primary-200" aria-hidden="true" />
            <div className="mt-3 flex gap-0.5 text-amber-400" role="img" aria-label="5 out of 5 stars">
              {Array.from({ length: 5 }, (_, star) => (
                <Star key={star} className="h-4 w-4 fill-current" aria-hidden="true" />
              ))}
            </div>
            <blockquote className="mt-4 flex-1 text-base leading-relaxed text-slate-700">&ldquo;{text}&rdquo;</blockquote>
            <figcaption className="mt-5 flex items-center gap-3 border-t border-line pt-4">
              <Avatar name={name} size="sm" />
              <span>
                <span className="block text-base font-semibold text-ink">{name}</span>
                <span className="block text-sm text-muted">{role}</span>
              </span>
            </figcaption>
          </motion.figure>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */

function Faq() {
  const settings = usePlatformSettings();
  const [open, setOpen] = useState(0);
  const questions = [
    { q: 'Do I have to pay to book an appointment?', a: 'No. Booking is free. The consultation fee shown on each doctor\'s profile is paid at the hospital on the day of your visit.' },
    { q: 'How do I know my appointment is confirmed?', a: 'A new booking starts as "Pending". As soon as the doctor confirms it, the status changes to "Confirmed" and you receive a notification in your dashboard.' },
    { q: 'Can I cancel or reschedule?', a: 'Yes. Open "My Appointments" in your dashboard to cancel or move an upcoming appointment to another free slot. A rescheduled appointment is confirmed again by the doctor.' },
    { q: 'How far in advance can I book?', a: `You can book up to ${settings.maxAdvanceBookingDays} days ahead, and at least ${settings.minLeadTimeMinutes} minutes before the slot starts.` },
    { q: 'Can two patients book the same time slot?', a: 'No. Each slot is reserved on the server at the moment of booking, so a slot can only ever belong to one patient.' },
    { q: 'How do doctors join the platform?', a: 'Doctor accounts are created by the hospital administration. If you are a doctor, please contact the administration through the contact page.' },
  ];

  return (
    <section className="border-t border-line bg-white py-20" id="faq">
      <div className="container-page grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div>
          <SectionHeading align="left" eyebrow="FAQ" title="Frequently asked questions" description="Everything you need to know before your first booking." />
          <Button to="/contact" variant="outline" className="mt-6" iconRight={ArrowRight}>
            Ask another question
          </Button>
        </div>
        <div className="divide-y divide-line rounded-2xl border border-line">
          {questions.map(({ q, a }, index) => {
            const expanded = open === index;
            return (
              <div key={q}>
                <h3>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-lg font-semibold text-ink hover:bg-slate-50"
                    aria-expanded={expanded}
                    aria-controls={`faq-panel-${index}`}
                    onClick={() => setOpen(expanded ? -1 : index)}
                  >
                    {q}
                    <ChevronDown className={cn('h-5 w-5 shrink-0 text-slate-400 transition-transform', expanded && 'rotate-180')} aria-hidden="true" />
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {expanded ? (
                    <motion.div
                      id={`faq-panel-${index}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <p className="px-5 pb-5 text-base leading-relaxed text-slate-600">{a}</p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Call to action                                                      */
/* ------------------------------------------------------------------ */

function CallToAction() {
  const { user } = useAuth();
  return (
    <section className="container-page py-20">
      <motion.div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary-700 via-primary-700 to-secondary-700 px-6 pt-14 pb-36 text-center sm:px-12 sm:pb-44" {...reveal}>
        <img src="/images/sigiriya-landscape.svg" alt="" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-56 w-full object-cover object-bottom select-none sm:h-72" />
        <div className="relative">
          <h2 className="text-3xl font-extrabold text-white sm:text-5xl">Ready to see a doctor?</h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-primary-50">
            Create your free account and book your first appointment today.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            {user ? (
              <Button to={user.role === 'patient' ? '/patient/book' : ROLE_HOME[user.role]} size="lg" variant="white" icon={CalendarCheck}>
                {user.role === 'patient' ? 'Book an appointment' : 'Open my dashboard'}
              </Button>
            ) : (
              <Button to="/register" size="lg" variant="white" icon={UserPlus}>
                Create free account
              </Button>
            )}
            <Button to="/doctors" size="lg" className="bg-white/10 text-white ring-1 ring-white/30 hover:bg-white/20" iconRight={ArrowRight}>
              Explore doctors
            </Button>
          </div>
        </div>
      </motion.div>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <Hero />
      <Statistics />
      <Specializations />
      <FeaturedDoctors />
      <HowItWorks />
      <SriLankaSection />
      <WhyChooseUs />
      <Testimonials />
      <Faq />
      <CallToAction />
    </>
  );
}
