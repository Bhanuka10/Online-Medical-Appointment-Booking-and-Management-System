import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, LogIn, Mail, ShieldCheck } from 'lucide-react';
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
    <div>
      <h1 className="text-2xl font-bold sm:text-3xl">Sign in to your account</h1>
      <p className="mt-2 text-sm text-muted">
        New to MediBook?{' '}
        <Link to="/register" className="font-semibold text-primary-600 hover:text-primary-700">
          Create a patient account
        </Link>
      </p>

      {formError || sessionError ? (
        <div role="alert" className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{formError || sessionError}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit(submit)} className="mt-6 space-y-4" noValidate>
        <Input
          label="Email address"
          type="email"
          icon={Mail}
          autoComplete="email"
          required
          error={errors.email?.message}
          {...register('email')}
        />
        <div>
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            error={errors.password?.message}
            {...register('password')}
          />
          <div className="mt-2 text-right">
            <Link to="/forgot-password" className="text-sm font-medium text-primary-600 hover:text-primary-700">
              Forgot your password?
            </Link>
          </div>
        </div>
        <Button type="submit" size="lg" fullWidth loading={isSubmitting} icon={LogIn}>
          Sign in
        </Button>
      </form>

      <p className="mt-6 flex items-center gap-2 text-xs text-muted">
        <ShieldCheck className="h-4 w-4 shrink-0 text-secondary-600" aria-hidden="true" />
        Doctor and administrator accounts are created by the hospital administration.
      </p>

      {usingEmulator ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4">
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">Demo accounts (local emulator)</p>
          <p className="mt-1 text-xs text-muted">
            Password for all: <span className="font-mono font-semibold text-ink">{DEMO_PASSWORD}</span>. Run{' '}
            <code className="font-mono">npm run seed</code> first.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {DEMO_ACCOUNTS.map((account) => (
              <Button key={account.role} variant="outline" size="sm" onClick={() => fillDemo(account.email)} title={account.email}>
                {ROLE_LABELS[account.role]}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
