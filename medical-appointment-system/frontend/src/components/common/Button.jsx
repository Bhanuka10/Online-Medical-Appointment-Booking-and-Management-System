import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/format';

const VARIANTS = {
  primary: 'bg-primary-600 text-white shadow-sm hover:bg-primary-700 active:bg-primary-800',
  secondary: 'bg-secondary-600 text-white shadow-sm hover:bg-secondary-700 active:bg-secondary-800',
  outline: 'border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50',
  subtle: 'bg-primary-50 text-primary-700 hover:bg-primary-100',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  danger: 'bg-red-600 text-white shadow-sm hover:bg-red-700 active:bg-red-800',
  dangerOutline: 'border border-red-200 bg-white text-red-600 hover:bg-red-50',
  white: 'bg-white text-primary-700 shadow-sm hover:bg-primary-50',
};

const SIZES = {
  sm: 'h-8 gap-1.5 rounded-lg px-3 text-xs',
  md: 'h-10 gap-2 rounded-lg px-4 text-sm',
  lg: 'h-12 gap-2 rounded-xl px-6 text-base',
  icon: 'h-9 w-9 rounded-lg',
};

/**
 * Button, or a router link that looks like one when `to` is given.
 *
 *   <Button onClick={save} loading={saving} icon={Save}>Save changes</Button>
 *   <Button to="/doctors" variant="outline" iconRight={ArrowRight}>Explore doctors</Button>
 */
export const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    icon: Icon,
    iconRight: IconRight,
    fullWidth = false,
    to,
    type = 'button',
    className,
    children,
    ...props
  },
  ref,
) {
  const classes = cn(
    'inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition-colors duration-150',
    'disabled:cursor-not-allowed disabled:opacity-55 aria-disabled:pointer-events-none aria-disabled:opacity-55',
    VARIANTS[variant],
    SIZES[size],
    fullWidth && 'w-full',
    className,
  );
  const iconSize = size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';
  const content = (
    <>
      {loading ? <Loader2 className={cn(iconSize, 'animate-spin')} aria-hidden="true" /> : Icon ? <Icon className={iconSize} aria-hidden="true" /> : null}
      {children}
      {IconRight && !loading ? <IconRight className={iconSize} aria-hidden="true" /> : null}
    </>
  );

  if (to) {
    return (
      <Link ref={ref} to={to} className={classes} aria-disabled={disabled || undefined} {...props}>
        {content}
      </Link>
    );
  }
  return (
    <button ref={ref} type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {content}
    </button>
  );
});
