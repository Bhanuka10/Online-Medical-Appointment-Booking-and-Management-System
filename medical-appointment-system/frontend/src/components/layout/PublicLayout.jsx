import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, LayoutDashboard, LogIn, Mail, MapPin, Menu, Phone, UserPlus, X } from 'lucide-react';
import { Logo } from './Logo';
import { PageTransition } from './PageTransition';
import { Button } from '../common';
import { useAuth } from '../../hooks/useAuth';
import { usePlatformSettings } from '../../hooks/usePlatformSettings';
import { PUBLIC_NAV } from '../../routes/navigation';
import { ROLE_HOME } from '../../utils/constants';
import { cn } from '../../utils/format';

function TopBar() {
  const settings = usePlatformSettings();
  return (
    <div className="hidden bg-gradient-to-r from-primary-800 via-primary-700 to-secondary-700 text-white sm:block">
      <div className="container-page flex h-10 items-center justify-between gap-4 text-sm">
        <p className="flex items-center gap-4">
          <a href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-1.5 font-medium hover:underline">
            <Phone className="h-4 w-4" aria-hidden="true" /> {settings.contactPhone}
          </a>
          <span className="hidden items-center gap-1.5 text-white/85 lg:inline-flex">
            <Clock className="h-4 w-4" aria-hidden="true" /> {settings.openingHours}
          </span>
        </p>
        <p className="inline-flex items-center gap-2">
          <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold tracking-wide uppercase">Emergency</span>
          <span className="text-white/90">Ambulance</span>
          <a href="tel:1990" className="font-bold hover:underline">1990</a>
        </p>
      </div>
    </div>
  );
}

function Navbar() {
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const linkClass = ({ isActive }) =>
    cn(
      'relative rounded-xl px-3.5 py-3 text-[18px] font-semibold whitespace-nowrap transition-colors xl:px-5 after:absolute after:inset-x-3.5 xl:after:inset-x-5 after:-bottom-[0.95rem] after:h-[3px] after:rounded-full after:transition-colors',
      isActive ? 'text-primary-700 after:bg-primary-600' : 'text-slate-700 after:bg-transparent hover:bg-primary-50/70 hover:text-primary-700',
    );

  const accountActions = loading ? null : user ? (
    <Button to={ROLE_HOME[user.role]} size="lg" icon={LayoutDashboard} className="shadow-lg shadow-primary-600/25">
      My dashboard
    </Button>
  ) : (
    <>
      <Button to="/login" variant="ghost" size="lg" icon={LogIn} className="px-4 text-[18px] whitespace-nowrap">
        Sign in
      </Button>
      <Button to="/register" size="lg" icon={UserPlus} className="text-[18px] whitespace-nowrap shadow-lg shadow-primary-600/25">
        Create account
      </Button>
    </>
  );

  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b bg-white/90 backdrop-blur-md transition-shadow',
        scrolled ? 'border-line shadow-card' : 'border-transparent',
      )}
    >
      <div className="container-page flex h-20 items-center justify-between gap-6 lg:h-[5.5rem]">
        <Logo size="lg" />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {PUBLIC_NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">{accountActions}</div>
        <button
          type="button"
          className="rounded-xl p-2.5 text-slate-700 hover:bg-slate-100 lg:hidden"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
        >
          {open ? <X className="h-7 w-7" /> : <Menu className="h-7 w-7" />}
        </button>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.div
            id="mobile-menu"
            className="overflow-hidden border-t border-line bg-white lg:hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <nav className="container-page flex flex-col gap-1 py-3" aria-label="Mobile">
              {PUBLIC_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn('rounded-xl px-4 py-3 text-lg font-semibold', isActive ? 'bg-primary-50 text-primary-700' : 'text-slate-700 hover:bg-slate-50')
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-line pt-3 [&>*]:w-full">{accountActions}</div>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}

function Footer() {
  const settings = usePlatformSettings();
  const contact = [
    { icon: MapPin, text: settings.address },
    { icon: Phone, text: settings.contactPhone, href: `tel:${settings.contactPhone.replace(/\s+/g, '')}` },
    { icon: Mail, text: settings.contactEmail, href: `mailto:${settings.contactEmail}` },
    { icon: Clock, text: settings.openingHours },
  ];

  return (
    <footer className="relative mt-auto overflow-hidden bg-slate-900 text-slate-300">
      <div className="absolute inset-0 bg-[url('/images/lotus-pattern.svg')] bg-[length:140px_140px] opacity-[0.05] invert" aria-hidden="true" />
      <div className="container-page relative grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-1">
          <Logo light />
          <p className="mt-4 max-w-xs text-base leading-relaxed text-slate-400">
            {settings.hospitalName} connects patients with trusted doctors. Find the right specialist, see real-time
            availability and book in minutes.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold tracking-wide text-white uppercase">Explore</h3>
          <ul className="mt-4 space-y-2.5 text-base">
            {PUBLIC_NAV.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="transition-colors hover:text-white">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold tracking-wide text-white uppercase">For patients</h3>
          <ul className="mt-4 space-y-2.5 text-base">
            <li><Link to="/doctors" className="transition-colors hover:text-white">Find a doctor</Link></li>
            <li><Link to="/register" className="transition-colors hover:text-white">Create an account</Link></li>
            <li><Link to="/login" className="transition-colors hover:text-white">Sign in</Link></li>
            <li><Link to="/#faq" className="transition-colors hover:text-white">Frequently asked questions</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold tracking-wide text-white uppercase">Contact</h3>
          <ul className="mt-4 space-y-3 text-base">
            {contact.map(({ icon: Icon, text, href }) => (
              <li key={text} className="flex items-start gap-3">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-secondary-400" aria-hidden="true" />
                {href ? <a href={href} className="transition-colors hover:text-white">{text}</a> : <span>{text}</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="relative border-t border-slate-800">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-sm text-slate-500 sm:flex-row">
          <p>
            &copy; {new Date().getFullYear()} {settings.hospitalName}. Academic demonstration project - IS 7108 Web Service Technology.
          </p>
          <p>All doctors, patients and appointments shown are fictional.</p>
        </div>
      </div>
    </footer>
  );
}

/** Shell of the public website: sticky navigation, page content, footer. */
export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-raised">
        Skip to content
      </a>
      <TopBar />
      <Navbar />
      <main id="main" className="public-canvas flex-1">
        <PageTransition>
          <Outlet />
        </PageTransition>
      </main>
      <Footer />
    </div>
  );
}
