import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CalendarPlus, ChevronDown, Clock, Home, Info, LayoutDashboard, LogIn, LogOut, Mail, MapPin, Menu, Phone, PhoneCall, Search, Stethoscope, UserPlus, UserRound, X } from 'lucide-react';
import { toast } from 'sonner';
import { Logo } from './Logo';
import { PageTransition } from './PageTransition';
import { Avatar, Button } from '../common';
import { useAuth } from '../../hooks/useAuth';
import { usePlatformSettings } from '../../hooks/usePlatformSettings';
import { PUBLIC_NAV } from '../../routes/navigation';
import { ROLE_HOME, ROLE_LABELS } from '../../utils/constants';
import { cn } from '../../utils/format';

const NAV_ICONS = {
  '/': Home,
  '/doctors': Stethoscope,
  '/about': Info,
  '/contact': PhoneCall,
};

const ROLE_QUICK_ACTION = {
  patient: { to: '/patient/book', label: 'Book appointment', icon: CalendarPlus },
  doctor: { to: '/doctor/schedule', label: 'My schedule', icon: Clock },
  admin: { to: '/admin/appointments', label: 'Manage appointments', icon: Stethoscope },
};

/** Closes a floating menu or panel on outside click, Escape key, or browser navigation. */
function useDismiss(open, onDismiss) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (ref.current && !ref.current.contains(event.target)) onDismiss();
    };
    const onKey = (event) => {
      if (event.key === 'Escape') onDismiss();
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onDismiss);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onDismiss);
    };
  }, [open, onDismiss]);
  return ref;
}

function TopBar() {
  const settings = usePlatformSettings();
  return (
    <div className="hidden border-b border-white/10 bg-gradient-to-r from-primary-900 via-primary-800 to-secondary-800 text-white sm:block">
      <div className="container-page flex h-9.5 items-center justify-between gap-4 text-xs sm:text-sm">
        <div className="flex min-w-0 items-center gap-3.5">
          <a
            href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
            className="inline-flex shrink-0 items-center gap-1.5 font-medium text-white/95 transition-colors hover:text-white"
          >
            <Phone className="h-3.5 w-3.5 text-secondary-300" aria-hidden="true" />
            <span>{settings.contactPhone}</span>
          </a>
          <span className="hidden h-3.5 w-px bg-white/20 lg:block" aria-hidden="true" />
          <span className="hidden items-center gap-1.5 truncate text-white/85 lg:inline-flex">
            <Clock className="h-3.5 w-3.5 shrink-0 text-secondary-300" aria-hidden="true" />
            <span className="truncate">{settings.openingHours}</span>
          </span>
          <span className="hidden h-3.5 w-px bg-white/20 xl:block" aria-hidden="true" />
          <a
            href={`mailto:${settings.contactEmail}`}
            className="hidden items-center gap-1.5 text-white/85 transition-colors hover:text-white xl:inline-flex"
          >
            <Mail className="h-3.5 w-3.5 text-secondary-300" aria-hidden="true" />
            <span>{settings.contactEmail}</span>
          </a>
        </div>

        <a
          href="tel:1990"
          className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white/10 px-3 py-0.5 text-xs font-medium text-white ring-1 ring-white/20 transition-colors hover:bg-white/20"
        >
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
          </span>
          <span className="font-bold tracking-wide text-red-200 uppercase">Emergency</span>
          <span className="text-white/40" aria-hidden="true">|</span>
          <span>
            Ambulance <strong className="font-bold text-white">1990</strong>
          </span>
        </a>
      </div>
    </div>
  );
}

function PublicUserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const basePath = ROLE_HOME[user.role];
  const profilePath = user.role === 'admin' ? `${basePath}/settings` : `${basePath}/profile`;
  const quickAction = ROLE_QUICK_ACTION[user.role];
  const QuickIcon = quickAction?.icon;
  const itemClass = 'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100';

  return (
    <div className="flex items-center gap-2">
      <Button to={basePath} size="md" icon={LayoutDashboard} className="shadow-md shadow-primary-600/20">
        My dashboard
      </Button>
      <div className="relative" ref={ref}>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-1.5 pr-2 transition-colors hover:border-slate-300 hover:bg-slate-50"
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label="Account menu"
        >
          <Avatar name={user.fullName} src={user.profileImage} size="xs" />
          <ChevronDown className={cn('h-4 w-4 text-slate-500 transition-transform duration-150', open && 'rotate-180')} aria-hidden="true" />
        </button>

        <AnimatePresence>
          {open ? (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.14 }}
              role="menu"
              className="absolute right-0 z-50 mt-2 w-64 origin-top-right rounded-2xl border border-line bg-white p-2 shadow-raised"
            >
              <div className="flex items-center gap-3 border-b border-line px-2.5 pt-1.5 pb-3">
                <Avatar name={user.fullName} src={user.profileImage} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
                  <p className="truncate text-xs text-muted">{ROLE_LABELS[user.role]}</p>
                </div>
              </div>
              <div className="space-y-0.5 pt-2">
                <Link to={basePath} role="menuitem" onClick={() => setOpen(false)} className={itemClass}>
                  <LayoutDashboard className="h-4 w-4 text-primary-600" aria-hidden="true" /> My dashboard
                </Link>
                {quickAction ? (
                  <Link to={quickAction.to} role="menuitem" onClick={() => setOpen(false)} className={itemClass}>
                    <QuickIcon className="h-4 w-4 text-secondary-600" aria-hidden="true" /> {quickAction.label}
                  </Link>
                ) : null}
                <Link to={profilePath} role="menuitem" onClick={() => setOpen(false)} className={itemClass}>
                  <UserRound className="h-4 w-4 text-slate-400" aria-hidden="true" /> {user.role === 'admin' ? 'Settings' : 'My profile'}
                </Link>
                <div className="my-1 border-t border-line" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onLogout();
                  }}
                  className={cn(itemClass, 'text-red-600 hover:bg-red-50')}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
                </button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Navbar() {
  const { user, loading, logout } = useAuth();
  const settings = usePlatformSettings();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open && !searchOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setSearchOpen(false);
      }
    };
    const onPointer = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setOpen(false);
        setSearchOpen(false);
      }
    };
    const onPopState = () => {
      setOpen(false);
      setSearchOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    window.addEventListener('popstate', onPopState);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
      window.removeEventListener('popstate', onPopState);
    };
  }, [open, searchOpen]);

  useEffect(() => {
    if (searchOpen) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [searchOpen]);

  const handleLogout = async () => {
    await logout();
    toast.success('You have been signed out.');
    navigate('/', { replace: true });
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchOpen(false);
    setOpen(false);
    setSearchQuery('');
    navigate(trimmed ? `/doctors?q=${encodeURIComponent(trimmed)}` : '/doctors', {
      state: { navSearchKey: Date.now() },
    });
  };

  return (
    <header
      ref={headerRef}
      className={cn(
        'sticky top-0 z-40 border-b transition-all duration-200',
        scrolled ? 'border-line bg-white/95 shadow-raised backdrop-blur-xl' : 'border-line/60 bg-white/85 backdrop-blur-md',
      )}
    >
      <div className="container-page flex h-[4.5rem] items-center justify-between gap-4 lg:h-20">
        <Logo size="lg" className="shrink-0" />

        <nav
          className="hidden items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1 lg:flex"
          aria-label="Main"
        >
          {PUBLIC_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors xl:px-5',
                  isActive ? 'text-primary-700' : 'text-slate-600 hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <motion.span
                      layoutId="public-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-white shadow-sm ring-1 ring-slate-200/70"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="relative z-10">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <button
            type="button"
            onClick={() => setSearchOpen((value) => !value)}
            aria-expanded={searchOpen}
            aria-controls="navbar-quick-search"
            aria-label={searchOpen ? 'Close doctor search' : 'Search doctors'}
            title="Search doctors"
            className={cn(
              'inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors',
              searchOpen
                ? 'border-primary-200 bg-primary-50 text-primary-700'
                : 'border-line bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-ink',
            )}
          >
            {searchOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
          </button>

          {loading ? (
            <div className="h-10 w-36 animate-pulse rounded-xl bg-slate-100" aria-hidden="true" />
          ) : user ? (
            <PublicUserMenu user={user} onLogout={handleLogout} />
          ) : (
            <>
              <Button to="/login" variant="ghost" size="md" icon={LogIn}>
                Sign in
              </Button>
              <Button to="/register" size="md" icon={UserPlus} className="shadow-md shadow-primary-600/20">
                Create account
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 lg:hidden">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setSearchOpen((value) => !value);
            }}
            aria-expanded={searchOpen}
            aria-controls="navbar-quick-search"
            aria-label={searchOpen ? 'Close doctor search' : 'Search doctors'}
            className={cn(
              'rounded-xl p-2.5 transition-colors',
              searchOpen ? 'bg-primary-50 text-primary-700' : 'text-slate-700 hover:bg-slate-100',
            )}
          >
            <Search className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="rounded-xl p-2.5 text-slate-700 transition-colors hover:bg-slate-100"
            onClick={() => {
              setSearchOpen(false);
              setOpen((value) => !value);
            }}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Expandable quick doctor search bar */}
      <AnimatePresence>
        {searchOpen ? (
          <motion.div
            id="navbar-quick-search"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="overflow-hidden border-t border-line bg-slate-50/95 backdrop-blur-md"
          >
            <form onSubmit={handleSearchSubmit} className="container-page flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center" role="search">
              <label className="relative flex-1">
                <span className="sr-only">Search doctors or specializations</span>
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search doctors by name or specialization..."
                  className="h-11 w-full rounded-xl border border-line bg-white pr-3 pl-10 text-sm text-ink placeholder:text-slate-400 focus:border-primary-500 focus:outline-none"
                />
              </label>
              <div className="flex items-center gap-2">
                <Button type="submit" size="md" icon={Search} className="flex-1 sm:flex-none">
                  Find doctors
                </Button>
                <Link
                  to="/doctors"
                  onClick={() => setSearchOpen(false)}
                  className="inline-flex h-10 items-center gap-1 rounded-xl border border-line bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Browse all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </form>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Mobile drawer */}
      <AnimatePresence>
        {open ? (
          <motion.div
            id="mobile-menu"
            className="overflow-hidden border-t border-line bg-white lg:hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <nav className="container-page flex flex-col gap-1 py-4" aria-label="Mobile">
              {PUBLIC_NAV.map((item) => {
                const Icon = NAV_ICONS[item.to] || Home;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3.5 py-3 text-base font-semibold transition-colors',
                        isActive ? 'bg-primary-50 text-primary-700' : 'text-slate-700 hover:bg-slate-50',
                      )
                    }
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}

              <div className="mt-3 border-t border-line pt-3">
                {loading ? (
                  <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100" aria-hidden="true" />
                ) : user ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5">
                      <Avatar name={user.fullName} src={user.profileImage} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
                        <p className="truncate text-xs text-muted">{ROLE_LABELS[user.role]}</p>
                      </div>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Button to={ROLE_HOME[user.role]} size="md" icon={LayoutDashboard} fullWidth onClick={() => setOpen(false)}>
                        My dashboard
                      </Button>
                      <Button
                        variant="outline"
                        size="md"
                        icon={LogOut}
                        fullWidth
                        onClick={() => {
                          setOpen(false);
                          handleLogout();
                        }}
                      >
                        Sign out
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button to="/login" variant="outline" size="md" icon={LogIn} fullWidth onClick={() => setOpen(false)}>
                      Sign in
                    </Button>
                    <Button to="/register" size="md" icon={UserPlus} fullWidth onClick={() => setOpen(false)}>
                      Create account
                    </Button>
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 sm:hidden">
                <a href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-1.5 font-medium text-ink">
                  <Phone className="h-3.5 w-3.5 text-primary-600" aria-hidden="true" />
                  {settings.contactPhone}
                </a>
                <a
                  href="tel:1990"
                  className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 font-semibold text-red-700 ring-1 ring-red-200"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-red-500" aria-hidden="true" />
                  Ambulance 1990
                </a>
              </div>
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
