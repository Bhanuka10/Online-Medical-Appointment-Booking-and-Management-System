import { forwardRef, useId, useState } from 'react';
import { AlertCircle, ChevronDown, Eye, EyeOff, Search, X } from 'lucide-react';
import { cn } from '../../utils/format';

const CONTROL =
  'block w-full rounded-lg border bg-white px-3.5 text-sm text-ink shadow-sm transition-colors placeholder:text-slate-400 ' +
  'focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500';
const controlBorder = (error) => (error ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : 'border-slate-300');

/** Label + control + hint / error message, wired together for screen readers. */
function Field({ id, label, error, hint, required, className, children }) {
  return (
    <div className={className}>
      {label ? (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
          {label}
          {required ? <span className="ml-0.5 text-red-500" aria-hidden="true">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-red-600">
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const describedBy = (id, error, hint) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

/**
 * Text input. Works with react-hook-form:  <Input label="Email" error={errors.email?.message} {...register('email')} />
 * `icon` shows a leading icon; type="password" gets a show/hide toggle.
 */
export const Input = forwardRef(function Input(
  { label, error, hint, required, icon: Icon, type = 'text', className, wrapperClassName, id: givenId, ...props },
  ref,
) {
  const generatedId = useId();
  const id = givenId || generatedId;
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={wrapperClassName}>
      <div className="relative">
        {Icon ? <Icon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" /> : null}
        <input
          ref={ref}
          id={id}
          type={isPassword && visible ? 'text' : type}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={cn(CONTROL, 'h-10', controlBorder(error), Icon && 'pl-10', isPassword && 'pr-10', className)}
          {...props}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setVisible((value) => !value)}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:text-slate-600"
            aria-label={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        ) : null}
      </div>
    </Field>
  );
});

/** Native select. `options` is [{ value, label }]; `placeholder` adds an empty first option. */
export const Select = forwardRef(function Select(
  { label, error, hint, required, options = [], placeholder, className, wrapperClassName, id: givenId, children, ...props },
  ref,
) {
  const generatedId = useId();
  const id = givenId || generatedId;
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={wrapperClassName}>
      <div className="relative">
        <select
          ref={ref}
          id={id}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={cn(CONTROL, 'h-10 appearance-none pr-9', controlBorder(error), className)}
          {...props}
        >
          {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      </div>
    </Field>
  );
});

export const Textarea = forwardRef(function Textarea(
  { label, error, hint, required, rows = 4, className, wrapperClassName, id: givenId, ...props },
  ref,
) {
  const generatedId = useId();
  const id = givenId || generatedId;
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={wrapperClassName}>
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={cn(CONTROL, 'resize-y py-2.5 leading-relaxed', controlBorder(error), className)}
        {...props}
      />
    </Field>
  );
});

export const Checkbox = forwardRef(function Checkbox({ label, error, className, id: givenId, ...props }, ref) {
  const generatedId = useId();
  const id = givenId || generatedId;
  return (
    <div className={className}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-600">
        <input
          ref={ref}
          id={id}
          type="checkbox"
          aria-invalid={error ? 'true' : undefined}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-primary-600"
          {...props}
        />
        <span>{label}</span>
      </label>
      {error ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
});

/** Search box with a clear button. Controlled: value + onChange(string). */
export function SearchInput({ value, onChange, placeholder = 'Search...', className, label = 'Search', ...props }) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className={cn(CONTROL, 'h-10 border-slate-300 pr-9 pl-10 [&::-webkit-search-cancel-button]:hidden')}
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600"
          aria-label="Clear search"
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}
