import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CircleCheck, KeyRound, Link2Off, LogIn } from 'lucide-react';
import { Button, Input, LoadingScreen } from '../../components/common';
import { authErrorMessage, authService } from '../../services/authService';
import { useAuth } from '../../hooks/useAuth';
import { newPasswordSchema } from '../../utils/validation';

/**
 * Handles Firebase email action links (?mode=resetPassword&oobCode=...).
 *
 * Used for "forgot password" and for the one-time password set-up link that
 * the administrator receives when creating a doctor account (AddDoctor).
 */
export default function AuthActionPage() {
  const [params] = useSearchParams();
  const mode = params.get('mode');
  const code = params.get('oobCode');
  const { user, logout } = useAuth();
  const [state, setState] = useState({ status: 'checking', email: '', error: '' });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: '', confirmPassword: '' } });

  useEffect(() => {
    if (mode !== 'resetPassword' || !code) {
      setState({ status: 'invalid', email: '', error: 'This link is incomplete or not supported.' });
      return;
    }
    let active = true;
    authService
      .verifyResetCode(code)
      .then((email) => active && setState({ status: 'ready', email, error: '' }))
      .catch((error) => active && setState({ status: 'invalid', email: '', error: authErrorMessage(error) }));
    return () => {
      active = false;
    };
  }, [mode, code]);

  const submit = async ({ password }) => {
    try {
      await authService.completePasswordReset(code, password);
      // Someone else may be signed in in this browser (for example the administrator who created the doctor).
      if (user && user.email !== state.email) await logout();
      setState((current) => ({ ...current, status: 'done' }));
    } catch (error) {
      setState((current) => ({ ...current, error: authErrorMessage(error) }));
    }
  };

  if (state.status === 'checking') return <LoadingScreen label="Checking your link..." />;

  if (state.status === 'invalid') {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-500">
          <Link2Off className="h-8 w-8" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-2xl font-bold">This link cannot be used</h1>
        <p className="mt-2 text-sm text-muted">{state.error}</p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Button to="/forgot-password">Request a new link</Button>
          <Button to="/login" variant="outline">
            Sign in
          </Button>
        </div>
      </div>
    );
  }

  if (state.status === 'done') {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CircleCheck className="h-9 w-9" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-2xl font-bold">Your password is set</h1>
        <p className="mt-2 text-sm text-muted">You can now sign in as {state.email}.</p>
        <Button to="/login" className="mt-6" icon={LogIn}>
          Sign in
        </Button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold sm:text-3xl">Choose a new password</h1>
      <p className="mt-2 text-sm text-muted">
        For <span className="font-semibold text-ink">{state.email}</span>
      </p>
      {state.error ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      ) : null}
      <form onSubmit={handleSubmit(submit)} className="mt-6 space-y-4" noValidate>
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          hint="At least 8 characters, with upper and lower case letters and a number."
          error={errors.password?.message}
          {...register('password')}
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          required
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" size="lg" fullWidth loading={isSubmitting} icon={KeyRound}>
          Save password
        </Button>
      </form>
    </div>
  );
}
