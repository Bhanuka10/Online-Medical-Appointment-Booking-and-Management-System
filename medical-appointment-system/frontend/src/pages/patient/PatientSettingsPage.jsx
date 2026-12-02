import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Image, LogOut, Save, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { ChangePasswordCard } from '../../components/account/ChangePasswordCard';
import { Avatar, Button, Card, CardHeader, ConfirmDialog, DetailItem, Input, PageHeader } from '../../components/common';
import { authApi } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_LABELS } from '../../utils/constants';
import { formatDateTime } from '../../utils/format';

/** Profile picture URL (UpdateUserProfile). Shared by patients and doctors. */
export function ProfileImageCard() {
  const { user, refreshUser } = useAuth();
  const [url, setUrl] = useState(user?.profileImage || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const trimmed = url.trim();

  const save = async () => {
    if (trimmed && !/^https?:\/\/\S+$/i.test(trimmed)) {
      setError('Enter an image URL starting with http:// or https://');
      return;
    }
    setSaving(true);
    try {
      await authApi.updateProfile({ profileImage: trimmed });
      await refreshUser();
      toast.success(trimmed ? 'Profile picture updated' : 'Profile picture removed');
    } catch (fault) {
      setError(fault.fieldErrors?.[0]?.message || fault.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader title="Profile picture" description="Paste a link to an image. Leave empty to show your initials." />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <Avatar name={user?.fullName} src={trimmed && !error ? trimmed : undefined} size="lg" />
        <div className="flex-1">
          <Input
            icon={Image}
            placeholder="https://..."
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              setError('');
            }}
            error={error}
            aria-label="Profile image URL"
          />
          <Button className="mt-3" icon={Save} onClick={save} loading={saving} disabled={trimmed === (user?.profileImage || '')}>
            Save picture
          </Button>
        </div>
      </div>
    </Card>
  );
}

/** Account settings: picture, password (Firebase) and sign-out. */
export default function PatientSettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [confirmLogout, setConfirmLogout] = useState(false);

  return (
    <>
      <PageHeader title="Settings" description="Manage your sign-in details and account preferences." />
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Account" description="Your sign-in account" />
            <dl className="grid gap-4 sm:grid-cols-2">
              <DetailItem label="Email">{user?.email}</DetailItem>
              <DetailItem label="Role">{ROLE_LABELS[user?.role]}</DetailItem>
              <DetailItem label="Account created">{formatDateTime(user?.createdAt)}</DetailItem>
              <DetailItem label="Last updated">{formatDateTime(user?.updatedAt)}</DetailItem>
            </dl>
            <p className="mt-5 flex items-start gap-2 rounded-lg bg-secondary-50 px-3 py-2.5 text-xs text-secondary-800">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              Your password is managed by Firebase Authentication and is never sent to or stored by the hospital system.
            </p>
          </Card>
          <ProfileImageCard />
        </div>
        <div className="space-y-6">
          <ChangePasswordCard />
          <Card>
            <CardHeader title="Sign out" description="End your session on this device." />
            <Button variant="dangerOutline" icon={LogOut} onClick={() => setConfirmLogout(true)}>
              Sign out
            </Button>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={async () => {
          await logout();
          navigate('/', { replace: true });
        }}
        title="Sign out?"
        message="You will need to sign in again to manage your appointments."
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        tone="primary"
      />
    </>
  );
}
