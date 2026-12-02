import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { Pencil, Plus, RefreshCw, Tags, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonCards,
  Textarea,
} from '../../components/common';
import { SPECIALIZATION_ICON_OPTIONS, SpecializationIcon } from '../../components/doctors/SpecializationIcon';
import { useDialog } from '../../components/doctor/appointmentHelpers';
import { adminApi, supportApi } from '../../services/api';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { cn } from '../../utils/format';
import { applyFieldErrors } from '../../utils/validation';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter a name (at least 2 characters)').max(60, 'Keep it under 60 characters'),
  description: z.string().trim().max(300, 'Keep it under 300 characters'),
  icon: z.string().min(1, 'Choose an icon'),
});

function SpecializationFormModal({ open, onClose, specialization, onSaved }) {
  const editing = Boolean(specialization);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', description: '', icon: 'stethoscope' } });

  useEffect(() => {
    if (open) {
      reset(
        specialization
          ? { name: specialization.name, description: specialization.description || '', icon: specialization.icon || 'stethoscope' }
          : { name: '', description: '', icon: 'stethoscope' },
      );
    }
  }, [open, specialization, reset]);

  const submit = async (values) => {
    try {
      const response = editing
        ? await adminApi.updateSpecialization(specialization.specializationId, values)
        : await adminApi.addSpecialization(values);
      toast.success(response.message);
      onSaved(response.specializations);
      onClose();
    } catch (fault) {
      if (!applyFieldErrors(fault, setError, ['name', 'description', 'icon'])) toast.error(fault.message);
    }
  };

  const icon = watch('icon');
  return (
    <Modal
      open={open}
      onClose={isSubmitting ? undefined : onClose}
      title={editing ? `Edit ${specialization.name}` : 'Add specialization'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="specialization-form" loading={isSubmitting} disabled={editing && !isDirty}>
            {editing ? 'Save changes' : 'Add specialization'}
          </Button>
        </>
      }
    >
      <form id="specialization-form" onSubmit={handleSubmit(submit)} className="grid gap-4" noValidate>
        <Input label="Name" required placeholder="e.g. Cardiology" error={errors.name?.message} {...register('name')} />
        <Textarea label="Description" rows={3} maxLength={300} error={errors.description?.message} {...register('description')} />
        <div className="flex items-end gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
            <SpecializationIcon name={icon} className="h-5 w-5" />
          </span>
          <Select label="Icon" options={SPECIALIZATION_ICON_OPTIONS} wrapperClassName="flex-1" error={errors.icon?.message} {...register('icon')} />
        </div>
      </form>
    </Modal>
  );
}

/** Medical departments (SOAP: GetSpecializations, ManageSpecializations ADD / UPDATE / DELETE). */
export default function SpecializationsPage() {
  const query = useSoapQuery(() => supportApi.specializations(), []);
  const list = query.data?.specializations || [];
  const form = useDialog();
  const remove = useDialog();
  const [deleting, setDeleting] = useState(false);

  const onSaved = (specializations) => query.setData((current) => ({ ...current, specializations, total: specializations.length }));

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      const response = await adminApi.deleteSpecialization(remove.item.specializationId);
      toast.success(response.message);
      onSaved(response.specializations);
      remove.close();
    } catch (fault) {
      toast.error(fault.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Specializations"
        description="Medical departments patients can filter by. A specialization with active doctors cannot be deleted."
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} onClick={() => query.refetch({ silent: false })}>
              Refresh
            </Button>
            <Button icon={Plus} onClick={() => form.show(null)}>
              Add specialization
            </Button>
          </>
        }
      />

      {query.loading ? (
        <SkeletonCards count={8} className="lg:grid-cols-3 xl:grid-cols-4" />
      ) : query.error ? (
        <Card>
          <ErrorState error={query.error} onRetry={query.refetch} title="Specializations could not be loaded" />
        </Card>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState icon={Tags} title="No specializations yet" action={<Button icon={Plus} onClick={() => form.show(null)}>Add specialization</Button>} />
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((item, index) => {
            const inUse = (item.doctorCount ?? 0) > 0;
            return (
              <motion.article
                key={item.specializationId}
                className="flex flex-col rounded-2xl border border-line bg-white p-5 shadow-card"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.3) }}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                    <SpecializationIcon name={item.icon} className="h-6 w-6" />
                  </span>
                  <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', inUse ? 'bg-secondary-50 text-secondary-700' : 'bg-slate-100 text-slate-500')}>
                    {item.doctorCount ?? 0} doctor{item.doctorCount === 1 ? '' : 's'}
                  </span>
                </div>
                <h2 className="mt-4 text-base font-semibold">{item.name}</h2>
                <p className="mt-1 line-clamp-3 flex-1 text-sm text-muted">{item.description || 'No description.'}</p>
                <p className="mt-3 font-mono text-xs text-slate-400">{item.specializationId}</p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button size="sm" variant="outline" icon={Pencil} onClick={() => form.show(item)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="dangerOutline"
                    icon={Trash2}
                    disabled={inUse}
                    title={inUse ? 'Reassign or deactivate its doctors first' : undefined}
                    onClick={() => remove.show(item)}
                  >
                    Delete
                  </Button>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      <SpecializationFormModal open={form.open} onClose={form.close} specialization={form.item} onSaved={onSaved} />
      <ConfirmDialog
        open={remove.open}
        onClose={remove.close}
        onConfirm={confirmDelete}
        loading={deleting}
        title={remove.item ? `Delete ${remove.item.name}?` : ''}
        message="The specialization will be removed permanently. This cannot be undone."
        confirmLabel="Delete specialization"
      />
    </>
  );
}
