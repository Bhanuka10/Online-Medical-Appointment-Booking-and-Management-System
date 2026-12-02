import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Card, CardHeader, Input } from '../common';
import { authErrorMessage, authService } from '../../services/authService';
import { changePasswordSchema } from '../../utils/validation';

/**
 * "Change password" form used on the settings / profile page of every role.
 *
 * Passwords are handled by Firebase Authentication only: the current password
 * is confirmed with Firebase and the new one is sent to Firebase directly.
 * Nothing on this card travels through the SOAP service.
 */
export function ChangePasswordCard({ className }) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', password: '', confirmPassword: '' },
  });

  const submit = async ({ currentPassword, password }) => {
    try {
      await authService.changePassword(currentPassword, password);
      toast.success('Password changed', { description: 'Use the new password the next time you sign in.' });
      reset();
    } catch (error) {
      if (['auth/invalid-credential', 'auth/wrong-password'].includes(error.code)) {
        setError('currentPassword', { type: 'server', message: 'The current password is incorrect.' });
      } else {
        toast.error(authErrorMessage(error));
      }
    }
  };

  return (
    <Card className={className}>
      <CardHeader title="Change password" description="Use at least 8 characters with upper and lower case letters and a number." />
      <form onSubmit={handleSubmit(submit)} className="grid gap-4 sm:max-w-md" noValidate>
        <Input
          label="Current password"
          type="password"
          autoComplete="current-password"
          required
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          required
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
        <div>
          <Button type="submit" loading={isSubmitting} icon={KeyRound}>
            Update password
          </Button>
        </div>
      </form>
    </Card>
  );
}
