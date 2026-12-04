import { Outlet } from 'react-router-dom';
import { CalendarCheck, ShieldCheck, Stethoscope } from 'lucide-react';
import { Logo } from './Logo';
import { PageTransition } from './PageTransition';

const POINTS = [
  { icon: Stethoscope, title: 'Trusted specialists', text: 'Verified doctors across eight medical specializations.' },
  { icon: CalendarCheck, title: 'Real-time availability', text: 'See open slots and book in under a minute.' },
  { icon: ShieldCheck, title: 'Private and secure', text: 'Your account is protected with secure authentication.' },
];

/** Split layout for sign-in, registration and password pages. */
export function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-slate-50 via-white to-secondary-50 p-12 text-ink lg:flex lg:flex-col lg:justify-between xl:p-16">
        <div className="pointer-events-none absolute inset-0 bg-[url('/images/medical-pattern.svg')] bg-[length:180px_180px] opacity-[0.07]" aria-hidden="true" />
        <div className="pointer-events-none absolute -top-28 -right-24 h-96 w-96 rounded-full bg-secondary-200/50 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-36 -left-28 h-[28rem] w-[28rem] rounded-full bg-primary-100/70 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative max-w-lg py-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-secondary-200 bg-white/80 px-3.5 py-1.5 text-xs font-bold tracking-wide text-secondary-800 shadow-sm">
            <span className="h-2 w-2 rounded-full bg-secondary-500" aria-hidden="true" />
            CARE THAT FITS YOUR LIFE
          </span>
          <h2 className="mt-6 text-4xl leading-tight font-extrabold tracking-tight text-slate-900 xl:text-5xl">
            Your health deserves a simpler way forward.
          </h2>
          <p className="mt-5 max-w-md text-base leading-relaxed text-slate-600">
            Book appointments with the right doctor and manage every visit from one place.
          </p>
          <ul className="mt-9 space-y-3">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-center gap-4 rounded-2xl border border-white/80 bg-white/75 p-4 shadow-[0_12px_30px_-24px_rgba(15,23,42,0.35)] backdrop-blur-sm">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary-50 text-secondary-700 ring-1 ring-secondary-100">
                  <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-bold text-slate-800">{title}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-slate-500">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">Academic demonstration project - all data is fictional.</p>
      </aside>

      <main className="relative flex min-h-screen flex-col overflow-hidden bg-white">
        <div className="pointer-events-none absolute inset-0 bg-[url('/images/medical-pattern.svg')] bg-[length:200px_200px] opacity-[0.022]" aria-hidden="true" />
        <div className="relative flex h-16 items-center px-6 lg:hidden">
          <Logo />
        </div>
        <div className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-xl">
            <PageTransition>
              <Outlet />
            </PageTransition>
          </div>
        </div>
      </main>
    </div>
  );
}
