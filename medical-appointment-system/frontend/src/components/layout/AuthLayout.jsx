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
      <aside className="relative hidden overflow-hidden bg-primary-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-primary-600" aria-hidden="true" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-primary-800/60" aria-hidden="true" />
        <div className="relative">
          <Logo light />
        </div>
        <div className="relative max-w-md">
          <h2 className="text-4xl leading-tight font-extrabold text-white">Your Health, Your Time, Your Care.</h2>
          <p className="mt-4 text-base leading-relaxed text-primary-100">
            Book appointments with the right doctor and manage every visit from one place.
          </p>
          <ul className="mt-10 space-y-6">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-primary-100">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-primary-200">Academic demonstration project - all data is fictional.</p>
      </aside>

      <main className="flex min-h-screen flex-col bg-white">
        <div className="flex h-16 items-center px-6 lg:hidden">
          <Logo />
        </div>
        <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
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
