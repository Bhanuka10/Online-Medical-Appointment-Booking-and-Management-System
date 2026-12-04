import { motion } from 'framer-motion';
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, Loader2, RefreshCw } from 'lucide-react';
import { Button } from './Button';
import { ACCOUNT_STATUS, APPOINTMENT_STATUS } from '../../utils/constants';
import { cn, initials } from '../../utils/format';

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

const TONES = {
  blue: 'bg-primary-50 text-primary-700 ring-primary-600/15',
  teal: 'bg-secondary-50 text-secondary-700 ring-secondary-600/15',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  red: 'bg-red-50 text-red-700 ring-red-600/15',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/15',
  fuchsia: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-600/15',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/15',
};
const DOTS = {
  blue: 'bg-primary-600',
  teal: 'bg-secondary-600',
  green: 'bg-emerald-600',
  amber: 'bg-amber-500',
  red: 'bg-red-600',
  violet: 'bg-violet-600',
  fuchsia: 'bg-fuchsia-600',
  slate: 'bg-slate-400',
};

export function Badge({ tone = 'slate', dot = false, className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset',
        TONES[tone] || TONES.slate,
        className,
      )}
    >
      {dot ? <span className={cn('h-1.5 w-1.5 rounded-full', DOTS[tone] || DOTS.slate)} aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

/** Appointment status: PENDING, CONFIRMED, REJECTED, CANCELLED, COMPLETED, NO_SHOW. */
export function StatusBadge({ status, className }) {
  const meta = APPOINTMENT_STATUS[status] || { label: status, tone: 'slate' };
  return (
    <Badge tone={meta.tone} dot className={className}>
      {meta.label}
    </Badge>
  );
}

/** Account status: ACTIVE / INACTIVE. */
export function AccountBadge({ status }) {
  const meta = ACCOUNT_STATUS[status] || { label: status || 'Unknown', tone: 'slate' };
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

/* ------------------------------------------------------------------ */
/* Avatar                                                              */
/* ------------------------------------------------------------------ */

const AVATAR_TINTS = [
  'bg-primary-100 text-primary-700',
  'bg-secondary-100 text-secondary-700',
  'bg-indigo-100 text-indigo-700',
  'bg-sky-100 text-sky-700',
  'bg-emerald-100 text-emerald-700',
  'bg-violet-100 text-violet-700',
];
const AVATAR_SIZES = {
  xs: 'h-7 w-7 text-xs',
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-16 w-16 text-xl',
  xl: 'h-24 w-24 text-3xl',
};

/** Profile image, or the person's initials on a tint derived from their name. */
export function Avatar({ name = '', src, size = 'md', square = false, className }) {
  const tint = AVATAR_TINTS[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % AVATAR_TINTS.length];
  const shape = square ? 'rounded-2xl' : 'rounded-full';
  if (src) {
    return <img src={src} alt={name} loading="lazy" className={cn('shrink-0 object-cover', shape, AVATAR_SIZES[size], className)} />;
  }
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center font-display font-bold', shape, tint, AVATAR_SIZES[size], className)}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

export function Card({ className, padded = true, children, ...props }) {
  return (
    <div className={cn('rounded-2xl border border-white/80 bg-white/95 shadow-card backdrop-blur-sm', padded && 'p-5 sm:p-6', className)} {...props}>
      {children}
    </div>
  );
}

/** Title row for a card: heading, optional description, optional action on the right. */
export function CardHeader({ title, description, action, className }) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h2 className="text-base font-semibold">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

const STAT_TONES = {
  blue: 'bg-primary-50 text-primary-600',
  teal: 'bg-secondary-50 text-secondary-600',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  red: 'bg-red-50 text-red-600',
  violet: 'bg-violet-50 text-violet-600',
  slate: 'bg-slate-100 text-slate-600',
};

/** Headline number with a label and icon:  <StatCard label="Upcoming" value={4} icon={CalendarClock} tone="blue" /> */
export function StatCard({ label, value, icon: Icon, tone = 'blue', hint, loading = false }) {
  return (
    <motion.div
      className={cn(
        'rounded-2xl border border-white/80 bg-gradient-to-br p-5 shadow-card',
        {
          blue: 'from-white via-white to-primary-50/80',
          teal: 'from-white via-white to-secondary-50/85',
          green: 'from-white via-white to-emerald-50/80',
          amber: 'from-white via-white to-amber-50/85',
          red: 'from-white via-white to-red-50/80',
          violet: 'from-white via-white to-violet-50/80',
          slate: 'from-white via-white to-slate-100/90',
        }[tone] || 'from-white via-white to-primary-50/80',
      )}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted">{label}</p>
          {loading ? (
            <div className="skeleton mt-2 h-8 w-16" />
          ) : (
            <p className="mt-1 font-display text-3xl font-bold text-ink">{value}</p>
          )}
          {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
        </div>
        {Icon ? (
          <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', STAT_TONES[tone] || STAT_TONES.blue)}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        ) : null}
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Page header                                                         */
/* ------------------------------------------------------------------ */

/** Title block at the top of every dashboard page. */
export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold sm:text-[1.7rem]">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Loading, empty and error states                                     */
/* ------------------------------------------------------------------ */

export function Spinner({ className }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-primary-600', className)} aria-label="Loading" />;
}

export function LoadingScreen({ label = 'Loading...' }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-muted" role="status">
      <Spinner className="h-8 w-8" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function Skeleton({ className }) {
  return <div className={cn('skeleton', className)} aria-hidden="true" />;
}

/** Placeholder rows for a list or table that is loading. */
export function SkeletonRows({ rows = 5, className }) {
  return (
    <div className={cn('divide-y divide-line', className)} role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 py-4">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="hidden h-6 w-20 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}

/** Placeholder grid of cards (doctor cards, appointment cards). */
export function SkeletonCards({ count = 6, className }) {
  return (
    <div className={cn('grid gap-5 sm:grid-cols-2 xl:grid-cols-3', className)} role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="rounded-2xl border border-line bg-white p-5 shadow-card">
          <div className="flex items-center gap-4">
            <Skeleton className="h-16 w-16 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <Skeleton className="mt-5 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-4/5" />
          <Skeleton className="mt-5 h-10 w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <Icon className="h-7 w-7" aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/** Shown when a SOAP call failed. `error` is the SoapFault; `onRetry` reloads. */
export function ErrorState({ error, onRetry, title = 'Something went wrong', className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)} role="alert">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-500">
        <AlertCircle className="h-7 w-7" aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted">{error?.message || 'Please try again in a moment.'}</p>
      {onRetry ? (
        <Button variant="outline" className="mt-5" icon={RefreshCw} onClick={() => onRetry({ silent: false })}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pagination                                                          */
/* ------------------------------------------------------------------ */

/** Pair with usePagination():  <Pagination {...pagination} onChange={pagination.setPage} /> */
export function Pagination({ page, pageCount, total, from, to, onChange, className }) {
  if (!total || pageCount <= 1) {
    return total ? (
      <p className={cn('px-1 pt-4 text-xs text-muted', className)}>
        Showing {total} {total === 1 ? 'result' : 'results'}
      </p>
    ) : null;
  }
  // First, last and the pages around the current one; gaps are shown as an ellipsis.
  const pages = [];
  for (let number = 1; number <= pageCount; number += 1) {
    if (number === 1 || number === pageCount || Math.abs(number - page) <= 1) pages.push(number);
    else if (pages[pages.length - 1] !== '...') pages.push('...');
  }
  const pageButton = 'flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors';

  return (
    <nav className={cn('flex flex-wrap items-center justify-between gap-3 pt-4', className)} aria-label="Pagination">
      <p className="text-xs text-muted">
        Showing <span className="font-semibold text-slate-700">{from}</span>-<span className="font-semibold text-slate-700">{to}</span> of{' '}
        <span className="font-semibold text-slate-700">{total}</span>
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(page - 1)}
          disabled={page === 1}
          className={cn(pageButton, 'text-slate-500 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent')}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pages.map((item, index) =>
          item === '...' ? (
            <span key={`gap-${index}`} className="px-1 text-sm text-slate-400">
              ...
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onChange(item)}
              aria-current={item === page ? 'page' : undefined}
              className={cn(pageButton, item === page ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-100')}
            >
              {item}
            </button>
          ),
        )}
        <button
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={page === pageCount}
          className={cn(pageButton, 'text-slate-500 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent')}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Tabs (segmented control)                                            */
/* ------------------------------------------------------------------ */

/** tabs: [{ value, label, count? }] */
export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={cn('scroll-slim inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1', className)} role="tablist">
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              'flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
              active ? 'bg-white text-ink shadow-sm' : 'text-slate-500 hover:text-slate-700',
            )}
          >
            {tab.label}
            {tab.count !== undefined ? (
              <span className={cn('rounded-full px-1.5 text-xs font-semibold', active ? 'bg-primary-50 text-primary-700' : 'bg-slate-200 text-slate-600')}>
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** Label / value pair used in detail views. */
export function DetailItem({ label, children, className }) {
  return (
    <div className={className}>
      <dt className="text-xs font-medium tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-1 text-sm font-medium break-words text-ink">{children || '-'}</dd>
    </div>
  );
}
