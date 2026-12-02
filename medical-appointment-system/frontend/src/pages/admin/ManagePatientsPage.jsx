import { useState } from 'react';
import { Ban, Eye, RefreshCw, UserCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import {
  AccountBadge,
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  DetailItem,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  SkeletonRows,
  StatusBadge,
} from '../../components/common';
import { byStartDescending, useDialog } from '../../components/doctor/appointmentHelpers';
import { adminApi, appointmentApi, patientApi } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { ageFrom, formatDate, formatDateTime, formatTimeRange, titleCase } from '../../utils/format';

function PatientDetailsModal({ patient, open, onClose, onToggleStatus }) {
  const appointments = useSoapQuery(() => appointmentApi.byPatient(patient.patientId), [patient?.patientId], {
    enabled: Boolean(open && patient),
  });
  if (!patient) return null;
  const list = [...(appointments.data?.appointments || [])].sort(byStartDescending);
  const age = ageFrom(patient.dateOfBirth);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={patient.fullName}
      description={`Patient ID ${patient.patientId} - registered ${formatDateTime(patient.createdAt)}`}
      footer={
        patient.accountStatus === 'INACTIVE' ? (
          <Button variant="secondary" icon={UserCheck} onClick={() => onToggleStatus(patient)}>
            Reactivate account
          </Button>
        ) : (
          <Button variant="dangerOutline" icon={Ban} onClick={() => onToggleStatus(patient)}>
            Deactivate account
          </Button>
        )
      }
    >
      <div className="flex items-center gap-4">
        <Avatar name={patient.fullName} size="lg" />
        <div>
          <AccountBadge status={patient.accountStatus || 'ACTIVE'} />
          <p className="mt-1 text-sm text-muted">{patient.totalAppointments ?? list.length} appointments in total</p>
        </div>
      </div>
      <dl className="mt-5 grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
        <DetailItem label="Email">{patient.email}</DetailItem>
        <DetailItem label="Phone">{patient.phone}</DetailItem>
        <DetailItem label="Date of birth">{patient.dateOfBirth ? `${formatDate(patient.dateOfBirth, 'short')}${age !== null ? ` (${age} years)` : ''}` : '-'}</DetailItem>
        <DetailItem label="Gender">{patient.gender ? titleCase(patient.gender) : '-'}</DetailItem>
        <DetailItem label="Address" className="sm:col-span-2">
          {patient.address}
        </DetailItem>
      </dl>

      <h3 className="mt-6 mb-2 text-sm font-semibold">Appointments</h3>
      {appointments.loading ? (
        <SkeletonRows rows={3} />
      ) : list.length === 0 ? (
        <p className="text-sm text-muted">This patient has not booked any appointments yet.</p>
      ) : (
        <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-xl border border-line">
          {list.map((item) => (
            <li key={item.appointmentId} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">
                  {item.doctorName} <span className="font-normal text-muted">- {item.specializationName}</span>
                </p>
                <p className="text-xs text-muted">
                  {formatDate(item.appointmentDate)}, {formatTimeRange(item.startTime, item.endTime)} - {item.appointmentId}
                </p>
              </div>
              <StatusBadge status={item.status} />
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

/** Patient accounts (SOAP: GetAllPatients, GetAppointmentsByPatient, UpdatePatient). */
export default function ManagePatientsPage() {
  const [query, setQuery] = useState('');
  const [accountStatus, setAccountStatus] = useState('');
  const search = useDebounce(query.trim());
  const patients = useSoapQuery(() => adminApi.patients({ query: search, accountStatus }), [search, accountStatus]);
  const list = patients.data?.patients || [];
  const pagination = usePagination(list, 12);
  const details = useDialog();
  const toggle = useDialog();
  const [busy, setBusy] = useState(false);

  const askToggle = (patient) => {
    details.close();
    toggle.show(patient);
  };

  const confirmToggle = async () => {
    const patient = toggle.item;
    const next = patient.accountStatus === 'INACTIVE' ? 'ACTIVE' : 'INACTIVE';
    setBusy(true);
    try {
      const response = await patientApi.update(patient.patientId, { accountStatus: next });
      toast.success(response.message);
      toggle.close();
      patients.refetch();
    } catch (fault) {
      toast.error(fault.message);
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Patient',
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar name={row.fullName} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{row.fullName}</p>
            <p className="truncate text-xs text-muted">{row.patientId}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      hideBelow: 'md',
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate">{row.email}</p>
          <p className="truncate text-xs text-muted">{row.phone}</p>
        </div>
      ),
    },
    {
      key: 'age',
      header: 'Age',
      hideBelow: 'lg',
      render: (row) => {
        const age = ageFrom(row.dateOfBirth);
        return age !== null ? `${age}` : '-';
      },
    },
    { key: 'totalAppointments', header: 'Appointments', align: 'center', hideBelow: 'sm', render: (row) => row.totalAppointments ?? 0 },
    { key: 'registered', header: 'Registered', hideBelow: '2xl', render: (row) => <span className="whitespace-nowrap">{formatDateTime(row.createdAt).split(',')[0]}</span> },
    { key: 'status', header: 'Status', render: (row) => <AccountBadge status={row.accountStatus || 'ACTIVE'} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (row) => (
        <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()} role="presentation">
          <Button size="icon" variant="ghost" title="View" aria-label={`View ${row.fullName}`} onClick={() => details.show(row)}>
            <Eye className="h-4 w-4" />
          </Button>
          {row.accountStatus === 'INACTIVE' ? (
            <Button size="icon" variant="ghost" className="text-emerald-600 hover:bg-emerald-50" title="Reactivate" aria-label={`Reactivate ${row.fullName}`} onClick={() => toggle.show(row)}>
              <UserCheck className="h-4 w-4" />
            </Button>
          ) : (
            <Button size="icon" variant="ghost" className="text-red-600 hover:bg-red-50" title="Deactivate" aria-label={`Deactivate ${row.fullName}`} onClick={() => toggle.show(row)}>
              <Ban className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const deactivating = toggle.item?.accountStatus !== 'INACTIVE';

  return (
    <>
      <PageHeader
        title="Manage patients"
        description="Search registered patients, review their appointments and manage account access."
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={() => patients.refetch({ silent: false })}>
            Refresh
          </Button>
        }
      />
      <Card padded={false}>
        <div className="grid gap-3 border-b border-line px-5 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] sm:px-6">
          <SearchInput value={query} onChange={setQuery} placeholder="Search by name, email, phone or ID" />
          <Select
            aria-label="Account status"
            placeholder="Any status"
            options={[
              { value: 'ACTIVE', label: 'Active' },
              { value: 'INACTIVE', label: 'Inactive' },
            ]}
            value={accountStatus}
            onChange={(event) => setAccountStatus(event.target.value)}
          />
        </div>
        <DataTable
          caption="Patients"
          columns={columns}
          rows={pagination.pageItems}
          rowKey={(row) => row.patientId}
          loading={patients.loading}
          error={patients.error}
          onRetry={patients.refetch}
          onRowClick={details.show}
          emptyIcon={Users}
          emptyTitle="No patients found"
          emptyDescription={query || accountStatus ? 'Try other filters.' : 'Patients appear here once they register.'}
        />
        <div className="px-5 pb-5 sm:px-6">
          <Pagination {...pagination} onChange={pagination.setPage} />
        </div>
      </Card>

      <PatientDetailsModal patient={details.item} open={details.open} onClose={details.close} onToggleStatus={askToggle} />
      <ConfirmDialog
        open={toggle.open}
        onClose={toggle.close}
        onConfirm={confirmToggle}
        loading={busy}
        tone={deactivating ? 'danger' : 'primary'}
        title={toggle.item ? `${deactivating ? 'Deactivate' : 'Reactivate'} ${toggle.item.fullName}?` : ''}
        message={
          deactivating
            ? 'The patient will no longer be able to sign in, and their upcoming appointments will be cancelled.'
            : 'The patient will be able to sign in and book appointments again.'
        }
        confirmLabel={deactivating ? 'Deactivate account' : 'Reactivate account'}
        cancelLabel="Go back"
      />
    </>
  );
}
