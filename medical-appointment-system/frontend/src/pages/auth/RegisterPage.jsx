import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Calendar, Lock, LogOut, Mail, Phone, UserPlus, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { Button, Checkbox, Input, LoadingScreen, Select, Textarea } from '../../components/common';
import { useAuth } from '../../hooks/useAuth';
import { usePlatformSettings } from '../../hooks/usePlatformSettings';
import { authErrorMessage } from '../../services/authService';
import { GENDER_OPTIONS, ROLE_HOME } from '../../utils/constants';
import { todayInZone } from '../../utils/format';
import { applyFieldErrors, patientProfileSchema, registerSchema } from '../../utils/validation';

const PROFILE_FIELDS = ['fullName', 'phone', 'dateOfBirth', 'gender', 'address'];

/** Shared profile inputs of both forms below. */
function ProfileFields({ register, errors }) {
  return (
    <>
      <Input
        label="Full name"
        icon={UserRound}
        autoComplete="name"
        required
        wrapperClassName="sm:col-span-2"
        error={errors.fullName?.message}
        {...register('fullName')}
      />
      <Input
        label="Phone number"
        type="tel"
        icon={Phone}
        autoComplete="tel"
        placeholder="+94 77 123 4567"
        required
        error={errors.phone?.message}
        {...register('phone')}
      />
      <Input
        label="Date of birth"
        type="date"
        icon={Calendar}
        max={todayInZone()}
        required
        error={errors.dateOfBirth?.message}
        {...register('dateOfBirth')}
      />
      <Select
        label="Gender"
        placeholder="Select..."
        options={GENDER_OPTIONS}
        required
        error={errors.gender?.message}
        {...register('gender')}
      />
      <div className="hidden sm:block" />
      <Textarea
        label="Address"
        rows={2}
        autoComplete="street-address"
        required
        wrapperClassName="sm:col-span-2"
        error={errors.address?.message}
        {...register('address')}
      />
    </>
  );
}

/** Signed in with Firebase but the profile was never created (for example the browser closed mid-registration). */
function CompleteProfileForm() {
  const { completeProfile, logout } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(patientProfileSchema),
    defaultValues: { fullName: '', phone: '', dateOfBirth: '', gender: '', address: '' },
  });

  const submit = async (values) => {
    try {
      await completeProfile(values);
      toast.success('Your profile is complete');
      navigate('/patient', { replace: true });
    } catch (fault) {
      if (!applyFieldErrors(fault, setError, PROFILE_FIELDS)) toast.error(fault.message);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold sm:text-3xl">Complete your profile</h1>
      <p className="mt-2 text-sm text-muted">Your sign-in account exists, but we still need a few details before you can book.</p>
      <form onSubmit={handleSubmit(submit)} className="mt-6 grid gap-4 sm:grid-cols-2" noValidate>
        <ProfileFields register={register} errors={errors} />
        <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row">
          <Button type="submit" size="lg" loading={isSubmitting} icon={UserPlus} className="sm:flex-1">
            Save and continue
          </Button>
          <Button variant="outline" size="lg" icon={LogOut} onClick={logout}>
            Sign out
          </Button>
        </div>
      </form>
    </div>
  );
}

/**
 * Patient registration. The Firebase account is created first (the password
 * never reaches the SOAP service), then RegisterPatient stores the profile.
 * The role is always "patient" - it is decided by the server, not the form.
 */
export default function RegisterPage() {
  const { user, loading, needsProfile, register: registerAccount } = useAuth();
  const settings = usePlatformSettings();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      dateOfBirth: '',
      gender: '',
      address: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  });

  if (loading) return <LoadingScreen />;
  if (user) return <Navigate to={ROLE_HOME[user.role] || '/'} replace />;
  if (needsProfile) return <CompleteProfileForm />;

  if (!settings.allowPatientRegistration) {
    return (
      <div>
        <h1 className="text-2xl font-bold">Registration is closed</h1>
        <p className="mt-2 text-sm text-muted">
          New patient registrations are temporarily disabled. Please contact us at {settings.contactPhone}.
        </p>
        <Button to="/login" className="mt-6">
          Back to sign in
        </Button>
      </div>
    );
  }

  const submit = async ({ confirmPassword: _confirm, acceptTerms: _terms, ...values }) => {
    try {
      const created = await registerAccount(values);
      toast.success(`Welcome, ${created.fullName.split(' ')[0]}!`, { description: 'Your patient account is ready.' });
      navigate('/patient', { replace: true });
    } catch (error) {
      if (error.code === 'auth/email-already-in-use') {
        setError('email', { type: 'server', message: authErrorMessage(error) });
      } else if (error.code?.startsWith('auth/')) {
        toast.error(authErrorMessage(error));
      } else if (!applyFieldErrors(error, setError, PROFILE_FIELDS)) {
        toast.error(error.message);
      }
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold sm:text-3xl">Create your patient account</h1>
      <p className="mt-2 text-sm text-muted">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-primary-600 hover:text-primary-700">
          Sign in
        </Link>
      </p>

      <form onSubmit={handleSubmit(submit)} className="mt-6 grid gap-4 sm:grid-cols-2" noValidate>
        <ProfileFields register={register} errors={errors} />
        <Input
          label="Email address"
          type="email"
          icon={Mail}
          autoComplete="email"
          required
          wrapperClassName="sm:col-span-2"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Password"
          type="password"
          icon={Lock}
          autoComplete="new-password"
          required
          hint="At least 8 characters, with upper and lower case letters and a number."
          error={errors.password?.message}
          {...register('password')}
        />
        <Input
          label="Confirm password"
          type="password"
          icon={Lock}
          autoComplete="new-password"
          required
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Checkbox
          className="sm:col-span-2"
          label="I understand this is an academic demonstration and I will only enter fictional data."
          error={errors.acceptTerms?.message}
          {...register('acceptTerms')}
        />
        <div className="sm:col-span-2">
          <Button type="submit" size="lg" fullWidth loading={isSubmitting} icon={UserPlus}>
            Create account
          </Button>
        </div>
      </form>
    </div>
  );
}
