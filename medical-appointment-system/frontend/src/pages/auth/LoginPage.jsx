import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowRight, HeartPulse, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Input } from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { authErrorMessage } from '../../services/authService';
import { usingEmulator } from '../../services/firebase';
import { ROLE_HOME, ROLE_LABELS } from '../../utils/constants';
import { loginSchema } from '../../utils/validation';

/** Seeded demo accounts (emulator only - see backend/scripts/seed.js). */
const DEMO_ACCOUNTS = [
  { role: 'patient', email: 'nimal.perera@example.com' },
  { role: 'doctor', email: 'anjali.fernando@medibook.example.com' },
  { role: 'admin', email: 'admin@medibook.example.com' },
];
const DEMO_PASSWORD = 'Demo@12345';

/** Where to go after signing in: the page the user wanted, if their role may open it. */
function destinationFor(user, from) {
  const home = ROLE_HOME[user.role] || '/';
  if (typeof from !== 'string' || !from.startsWith('/')) return home;
  const area = from.split('/')[1];
  if (['patient', 'doctor', 'admin'].includes(area) && area !== user.role) return home;
  return from;
}

/**
 * Sign-in page. Firebase Authentication checks the password; the SOAP
 * operation ValidateUser then returns the server-side role used for the redirect.
 */
export default function LoginPage() {
  const { login, error: sessionError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const submit = async ({ email, password }) => {
    setFormError('');
    try {
      const { user, needsProfile } = await login(email, password);
      if (needsProfile) {
        navigate('/register', { replace: true });
        return;
      }
      toast.success(`Welcome back, ${user.fullName.split(' ')[0]}`, { description: `Signed in as ${ROLE_LABELS[user.role]}` });
      navigate(destinationFor(user, location.state?.from), { replace: true });
    } catch (error) {
      // Firebase errors carry an auth/* code; SOAP faults carry their own message.
      setFormError(error.code?.startsWith('auth/') ? authErrorMessage(error) : error.message);
    }
  };

  const fillDemo = (email) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', DEMO_PASSWORD, { shouldValidate: true });
  };

  return (
    <section className="relative overflow-hidden rounded-[28px] border border-slate-200/80 bg-white/95 px-5 py-7 shadow-[0_24px_60px_-30px_rgba(15,23,42,0.28)] backdrop-blur-sm sm:px-9 sm:py-9">
      <div className="pointer-events-none absolute -top-20 -right-20 h-44 w-44 rounded-full bg-primary-100/70 blur-3xl" aria-hidden="true" />
      <div className="relative">
        <div className="mb-6 flex items-center justify-between">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 text-white shadow-lg shadow-primary-600/20">
            <HeartPulse className="h-6 w-6" aria-hidden="true" />
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-secondary-200 bg-secondary-50 px-3 py-1 text-xs font-semibold text-secondary-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Secure access
          </span>
        </div>

        <h1 className="text-3xl font-extrabold sm:text-[2.25rem]">Welcome back</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
          Sign in to manage your appointments and healthcare services.
        </p>

        {formError || sessionError ? (
          <div role="alert" className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{formError || sessionError}</p>
          </div>
        ) : null}

        <form onSubmit={handleSubmit(submit)} className="mt-7 space-y-5" noValidate>
          <Input
            label="Email address"
            type="email"
            icon={Mail}
            autoComplete="email"
            placeholder="you@example.com"
            required
            className="h-12 rounded-xl"
            error={errors.email?.message}
            {...register('email')}
          />
          <div>
            <Input
              label="Password"
              type="password"
              icon={LockKeyhole}
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              className="h-12 rounded-xl"
              error={errors.password?.message}
              {...register('password')}
            />
            <div className="mt-2.5 text-right">
              <Link to="/forgot-password" className="text-sm font-semibold text-primary-600 transition-colors hover:text-primary-700">
                Forgot password?
              </Link>
            </div>
          </div>
          <Button type="submit" size="lg" fullWidth loading={isSubmitting} iconRight={ArrowRight} className="mt-1 rounded-xl shadow-lg shadow-primary-600/15">
            Sign in
          </Button>
        </form>

        <div className="my-6 flex items-center gap-3" aria-hidden="true">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-xs font-medium text-slate-400">New to MediBook?</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <Link
          to="/register"
          className="flex h-12 w-full items-center justify-center rounded-xl border border-primary-200 bg-primary-50 text-sm font-bold text-primary-700 transition-colors hover:border-primary-300 hover:bg-primary-100"
        >
          Create a patient account
          <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
        </Link>

        {usingEmulator ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/90 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-wide text-slate-600 uppercase">Demo accounts</p>
                <p className="mt-1 text-xs text-muted">
                  Password: <span className="font-mono font-semibold text-ink">{DEMO_PASSWORD}</span>
                </p>
              </div>
              <span className="rounded-md bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">LOCAL</span>
            </div>
            <p className="mt-2 text-xs text-muted">
              Run <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 ring-1 ring-slate-200">npm run seed</code> first.
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <Button key={account.role} variant="outline" size="sm" onClick={() => fillDemo(account.email)} title={account.email}>
                  {ROLE_LABELS[account.role]}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-secondary-600" aria-hidden="true" />
            Doctor and administrator accounts are created by the hospital administration.
          </p>
        )}
      </div>
    </section>
  );
}
