import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Mail, MailCheck, Send } from 'lucide-react';
import { Button, Input } from '../../components/common';
import { authErrorMessage, authService } from '../../services/authService';
import { usingEmulator } from '../../services/firebase';
import { fields } from '../../utils/validation';

const schema = z.object({ email: fields.email });

/** Sends a Firebase password-reset email. */
export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState('');
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  const submit = async ({ email }) => {
    try {
      await authService.sendPasswordReset(email);
      setSentTo(email);
    } catch (error) {
      // Do not reveal whether an account exists for this address.
      if (error.code === 'auth/user-not-found') setSentTo(email);
      else setError('email', { type: 'server', message: authErrorMessage(error) });
    }
  };

  if (sentTo) {
    return (
      <div className="text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary-50 text-primary-600">
          <MailCheck className="h-8 w-8" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-2xl font-bold">Check your inbox</h1>
        <p className="mt-2 text-sm text-muted">
          If an account exists for <span className="font-semibold text-ink">{sentTo}</span>, you will receive a link to choose a
          new password.
        </p>
        {usingEmulator ? (
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Local emulator: the email is not sent. Open the Auth tab of the Emulator UI (http://127.0.0.1:4000/auth) to find the link.
          </p>
        ) : null}
        <Button to="/login" variant="outline" className="mt-6" icon={ArrowLeft}>
          Back to sign in
        </Button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold sm:text-3xl">Reset your password</h1>
      <p className="mt-2 text-sm text-muted">Enter the email address of your account and we will send you a reset link.</p>
      <form onSubmit={handleSubmit(submit)} className="mt-6 space-y-4" noValidate>
        <Input label="Email address" type="email" icon={Mail} autoComplete="email" required error={errors.email?.message} {...register('email')} />
        <Button type="submit" size="lg" fullWidth loading={isSubmitting} icon={Send}>
          Send reset link
        </Button>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-primary-600 hover:text-primary-700">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to sign in
        </Link>
      </p>
    </div>
  );
}
