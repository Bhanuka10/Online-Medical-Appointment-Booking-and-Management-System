import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCheck, ChevronDown, ChevronsLeft, ChevronsRight, Globe, LogOut, Menu, UserRound, X } from 'lucide-react';
import { toast } from 'sonner';
import { Logo } from './Logo';
import { PageTransition } from './PageTransition';
import { Avatar, ConfirmDialog, EmptyState } from '../common';
import { NotificationProvider, useNotifications } from '../../context/NotificationContext';
import { useAuth } from '../../hooks/useAuth';
import { DASHBOARD_NAV } from '../../routes/navigation';
import { ROLE_HOME, ROLE_LABELS } from '../../utils/constants';
import { cn, timeAgo } from '../../utils/format';

const COLLAPSE_KEY = 'medibook.sidebar.collapsed';

/** Closes a dropdown when the user clicks elsewhere or presses Escape. */
function useDismiss(open, onDismiss) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => {
      if (ref.current && !ref.current.contains(event.target)) onDismiss();
    };
    const onKey = (event) => event.key === 'Escape' && onDismiss();
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onDismiss]);
  return ref;
}

const dropdownMotion = {
  initial: { opacity: 0, y: -6, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -6, scale: 0.98 },
  transition: { duration: 0.14 },
};

function SidebarNav({ items, collapsed, unreadCount, onNavigate, onLogout }) {
  const itemClass = (isActive) =>
    cn(
      'group relative flex h-10 items-center gap-3 rounded-lg text-sm font-medium transition-colors',
      collapsed ? 'justify-center px-0' : 'px-3',
      isActive ? 'bg-primary-50 text-primary-700' : 'text-slate-600 hover:bg-slate-100 hover:text-ink',
    );

  return (
    <nav className="scroll-slim flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4" aria-label="Dashboard">
      {items.map(({ to, label, icon: Icon, end, badge }) => {
        const count = badge === 'notifications' ? unreadCount : 0;
        return (
          <NavLink key={to} to={to} end={end} onClick={onNavigate} title={collapsed ? label : undefined} className={({ isActive }) => itemClass(isActive)}>
            {({ isActive }) => (
              <>
                {isActive ? <span className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-primary-600" aria-hidden="true" /> : null}
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {collapsed ? <span className="sr-only">{label}</span> : <span className="truncate">{label}</span>}
                {count > 0 ? (
                  <span
                    className={cn(
                      'flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-600 px-1.5 text-xs font-bold text-white',
                      collapsed ? 'absolute top-0.5 right-1.5 h-4 min-w-4 px-1 text-[11px]' : 'ml-auto',
                    )}
                    aria-label={`${count} unread`}
                  >
                    {count > 9 ? '9+' : count}
                  </span>
                ) : null}
              </>
            )}
          </NavLink>
        );
      })}
      <div className="mt-auto border-t border-line pt-3">
        <button type="button" onClick={onLogout} title={collapsed ? 'Logout' : undefined} className={cn(itemClass(false), 'w-full hover:bg-red-50 hover:text-red-600')}>
          <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
          {collapsed ? <span className="sr-only">Logout</span> : <span>Logout</span>}
        </button>
      </div>
    </nav>
  );
}

function NotificationBell({ basePath }) {
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const latest = notifications.slice(0, 6);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink"
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 ? (
          <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white ring-2 ring-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>
      <AnimatePresence>
        {open ? (
          <motion.div
            {...dropdownMotion}
            className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] origin-top-right rounded-2xl border border-line bg-white shadow-raised"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-sm font-semibold">Notifications</p>
              {unreadCount > 0 ? (
                <button type="button" onClick={markAllRead} className="flex items-center gap-1 text-xs font-medium text-primary-600 hover:text-primary-700">
                  <CheckCheck className="h-3.5 w-3.5" /> Mark all as read
                </button>
              ) : null}
            </div>
            {latest.length === 0 ? (
              <EmptyState icon={Bell} title="You're all caught up" description="New notifications will appear here." className="py-8" />
            ) : (
              <ul className="scroll-slim max-h-80 divide-y divide-line overflow-y-auto">
                {latest.map((item) => (
                  <li key={item.notificationId}>
                    <button
                      type="button"
                      onClick={() => markRead(item.notificationId)}
                      className={cn('flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50', !item.isRead && 'bg-primary-50/40')}
                    >
                      <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', item.isRead ? 'bg-transparent' : 'bg-primary-600')} aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-ink">{item.title}</span>
                        <span className="mt-0.5 line-clamp-2 block text-xs text-muted">{item.message}</span>
                        <span className="mt-1 block text-xs text-slate-400">{timeAgo(item.createdAt)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Link
              to={`${basePath}/notifications`}
              onClick={() => setOpen(false)}
              className="block rounded-b-2xl border-t border-line px-4 py-3 text-center text-sm font-medium text-primary-600 hover:bg-slate-50"
            >
              View all notifications
            </Link>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function UserMenu({ user, basePath, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const profilePath = user.role === 'admin' ? `${basePath}/settings` : `${basePath}/profile`;
  const itemClass = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100';

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2.5 rounded-xl p-1 pr-2 transition-colors hover:bg-slate-100"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
      >
        <Avatar name={user.fullName} src={user.profileImage} size="sm" />
        <span className="hidden min-w-0 text-left sm:block">
          <span className="block max-w-36 truncate text-sm leading-tight font-semibold text-ink">{user.fullName}</span>
          <span className="block text-xs leading-tight text-muted">{ROLE_LABELS[user.role]}</span>
        </span>
        <ChevronDown className={cn('hidden h-4 w-4 text-slate-400 transition-transform sm:block', open && 'rotate-180')} />
      </button>
      <AnimatePresence>
        {open ? (
          <motion.div {...dropdownMotion} role="menu" className="absolute right-0 z-40 mt-2 w-60 origin-top-right rounded-2xl border border-line bg-white p-2 shadow-raised">
            <div className="border-b border-line px-3 pt-1 pb-3">
              <p className="truncate text-sm font-semibold">{user.fullName}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            <div className="pt-2">
              <Link to={profilePath} role="menuitem" onClick={() => setOpen(false)} className={itemClass}>
                <UserRound className="h-4 w-4 text-slate-400" /> {user.role === 'admin' ? 'Settings' : 'My profile'}
              </Link>
              <Link to="/" role="menuitem" onClick={() => setOpen(false)} className={itemClass}>
                <Globe className="h-4 w-4 text-slate-400" /> Visit website
              </Link>
              <button type="button" role="menuitem" onClick={onLogout} className={cn(itemClass, 'text-red-600 hover:bg-red-50')}>
                <LogOut className="h-4 w-4" /> Logout
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function DashboardShell() {
  const { user, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === 'true');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const items = DASHBOARD_NAV[user.role];
  const basePath = ROLE_HOME[user.role];
  const current = [...items].sort((a, b) => b.to.length - a.to.length).find((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)));

  useEffect(() => setMobileOpen(false), [location.pathname]);
  useEffect(() => localStorage.setItem(COLLAPSE_KEY, String(collapsed)), [collapsed]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      toast.success('You have been signed out.');
      navigate('/', { replace: true });
    } finally {
      setLoggingOut(false);
      setConfirmLogout(false);
    }
  };

  return (
    <div className="dashboard-canvas flex min-h-screen">
      {/* Desktop sidebar */}
      <motion.aside
        className="sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-white lg:flex"
        initial={false}
        animate={{ width: collapsed ? 76 : 264 }}
        transition={{ duration: 0.2, ease: 'easeInOut' }}
      >
        <div className={cn('flex h-16 shrink-0 items-center border-b border-line', collapsed ? 'justify-center px-2' : 'justify-between px-5')}>
          <Logo to={basePath} compact={collapsed} />
          {collapsed ? null : (
            <button type="button" onClick={() => setCollapsed(true)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Collapse sidebar">
              <ChevronsLeft className="h-5 w-5" />
            </button>
          )}
        </div>
        {collapsed ? (
          <button type="button" onClick={() => setCollapsed(false)} className="mx-auto mt-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Expand sidebar">
            <ChevronsRight className="h-5 w-5" />
          </button>
        ) : null}
        <SidebarNav items={items} collapsed={collapsed} unreadCount={unreadCount} onLogout={() => setConfirmLogout(true)} />
      </motion.aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-slate-900/50"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-overlay"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
            >
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
                <Logo to={basePath} />
                <button type="button" onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close menu">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <SidebarNav items={items} collapsed={false} unreadCount={unreadCount} onNavigate={() => setMobileOpen(false)} onLogout={() => setConfirmLogout(true)} />
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <button type="button" onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink sm:text-base">{current?.label || 'Dashboard'}</p>
            <p className="hidden text-xs text-muted sm:block">{ROLE_LABELS[user.role]} portal</p>
          </div>
          <NotificationBell basePath={basePath} />
          <span className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />
          <UserMenu user={user} basePath={basePath} onLogout={() => setConfirmLogout(true)} />
        </header>

        <main className="relative flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="pointer-events-none absolute inset-0 bg-[url('/images/medical-pattern.svg')] bg-[length:220px_220px] opacity-[0.045]" aria-hidden="true" />
          <div className="relative mx-auto w-full max-w-7xl">
            <PageTransition>
              <Outlet />
            </PageTransition>
          </div>
        </main>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={handleLogout}
        loading={loggingOut}
        title="Sign out?"
        message="You will need to sign in again to manage your appointments."
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        tone="primary"
      />
    </div>
  );
}

/** Shell shared by the patient, doctor and administrator dashboards. */
export function DashboardLayout() {
  return (
    <NotificationProvider>
      <DashboardShell />
    </NotificationProvider>
  );
}
