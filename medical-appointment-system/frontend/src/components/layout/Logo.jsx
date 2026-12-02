import { Link } from 'react-router-dom';
import { APP_NAME } from '../../utils/constants';
import { cn } from '../../utils/format';

/** Medical cross mark + word mark. `compact` shows only the mark. */
export function Logo({ to = '/', compact = false, light = false, size = 'md', className }) {
  const large = size === 'lg';
  return (
    <Link to={to} className={cn('inline-flex items-center', size === 'lg' ? 'gap-3' : 'gap-2.5', className)} aria-label={`${APP_NAME} home`}>
      <span className={cn('flex shrink-0 items-center justify-center rounded-xl bg-primary-600 shadow-sm', large ? 'h-12 w-12 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 shadow-lg shadow-primary-600/30' : 'h-9 w-9')}>
        <svg viewBox="0 0 24 24" className={large ? 'h-6 w-6' : 'h-5 w-5'} aria-hidden="true">
          <path d="M9.5 3h5v6.5H21v5h-6.5V21h-5v-6.5H3v-5h6.5z" fill="#ffffff" />
        </svg>
      </span>
      {compact ? null : (
        <span className={cn('font-display font-extrabold tracking-tight', large ? 'text-[1.7rem]' : 'text-xl', light ? 'text-white' : 'text-ink')}>
          Medi<span className={light ? 'text-secondary-300' : 'text-primary-600'}>Book</span>
        </span>
      )}
    </Link>
  );
}
