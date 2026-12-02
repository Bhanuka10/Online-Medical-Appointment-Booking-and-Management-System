import { useMemo, useState } from 'react';
import { RefreshCw, Users } from 'lucide-react';
import {
  Avatar,
  Button,
  Card,
  DataTable,
  DetailItem,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  SkeletonRows,
  StatusBadge,
} from '../../components/common';
import { byStartDescending, useDialog } from '../../components/doctor/appointmentHelpers';
import { appointmentApi, supportApi } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { ageFrom, formatDate, formatTimeRange, titleCase } from '../../utils/format';

/** Patient record with their appointments with this doctor only. */
function PatientModal({ patient, open, onClose }) {
  // Loaded once the first time a patient is opened, then filtered per patient.
  const appointments = useSoapQuery(() => appointmentApi.byDoctor(), [], { enabled: open || Boolean(patient) });
  if (!patient) return null;
  const visits = (appointments.data?.appointments || []).filter((item) => item.patientId === patient.patientId).sort(byStartDescending);
  const age = ageFrom(patient.dateOfBirth);

  return (
    <Modal open={open} onClose={onClose} size="lg" title={patient.fullName} description={`Patient ID ${patient.patientId}`}>
      <div className="flex items-center gap-4">
        <Avatar name={patient.fullName} size="lg" />
        <dl className="grid flex-1 gap-4 sm:grid-cols-3">
          <DetailItem label="Age">{age !== null ? `${age} years` : '-'}</DetailItem>
          <DetailItem label="Gender">{patient.gender ? titleCase(patient.gender) : '-'}</DetailItem>
          <DetailItem label="Visits with you">{patient.totalAppointments ?? visits.length}</DetailItem>
        </dl>
      </div>
      <dl className="mt-5 grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
        <DetailItem label="Phone">{patient.phone}</DetailItem>
        <DetailItem label="Email">{patient.email}</DetailItem>
        <DetailItem label="Address" className="sm:col-span-2">
          {patient.address}
        </DetailItem>
      </dl>

      <h3 className="mt-6 mb-2 text-sm font-semibold">Appointments with you</h3>
      {appointments.loading ? (
        <SkeletonRows rows={3} />
      ) : visits.length === 0 ? (
        <p className="text-sm text-muted">No appointments found.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {visits.map((visit) => (
            <li key={visit.appointmentId} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">
                  {formatDate(visit.appointmentDate)}, {formatTimeRange(visit.startTime, visit.endTime)}
                </p>
                <p className="mt-0.5 line-clamp-1 text-xs text-muted">{visit.reason}</p>
                {visit.doctorNotes ? <p className="mt-1 line-clamp-2 text-xs text-secondary-800">Notes: {visit.doctorNotes}</p> : null}
              </div>
              <StatusBadge status={visit.status} />
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

/** Patients who have booked this doctor (SOAP: GetDoctorPatients). */
export default function DoctorPatientsPage() {
  const patients = useSoapQuery(() => supportApi.doctorPatients(), []);
  const [query, setQuery] = useState('');
  const search = useDebounce(query.trim().toLowerCase(), 200);
  const details = useDialog();

  const rows = useMemo(
    () =>
      (patients.data?.patients || []).filter(
        (patient) => !search || [patient.fullName, patient.email, patient.phone, patient.patientId].some((value) => (value || '').toLowerCase().includes(search)),
      ),
    [patients.data, search],
  );
  const pagination = usePagination(rows, 12);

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
          <p className="truncate text-ink">{row.phone || '-'}</p>
          <p className="truncate text-xs text-muted">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'age',
      header: 'Age / gender',
      hideBelow: 'lg',
      render: (row) => {
        const age = ageFrom(row.dateOfBirth);
        return `${age !== null ? `${age} y` : '-'} / ${row.gender ? titleCase(row.gender) : '-'}`;
      },
    },
    { key: 'totalAppointments', header: 'Visits', align: 'center', render: (row) => row.totalAppointments ?? 0 },
    {
      key: 'last',
      header: 'Last appointment',
      hideBelow: 'sm',
      render: (row) => <span className="whitespace-nowrap">{row.lastAppointmentDate ? formatDate(row.lastAppointmentDate) : '-'}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Patient information"
        description="Patients who have booked an appointment with you. Only you and the administration can see these details."
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={() => patients.refetch({ silent: false })}>
            Refresh
          </Button>
        }
      />
      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <SearchInput value={query} onChange={setQuery} placeholder="Search by name, phone or email" className="w-full sm:w-80" />
          <p className="text-sm text-muted">{patients.data ? `${rows.length} patient${rows.length === 1 ? '' : 's'}` : ''}</p>
        </div>
        <DataTable
          caption="My patients"
          columns={columns}
          rows={pagination.pageItems}
          rowKey={(row) => row.patientId}
          loading={patients.loading}
          error={patients.error}
          onRetry={patients.refetch}
          onRowClick={details.show}
          emptyIcon={Users}
          emptyTitle={search ? 'No patients match' : 'No patients yet'}
          emptyDescription={search ? 'Try another search.' : 'Patients appear here after their first booking with you.'}
        />
        <div className="px-5 pb-5 sm:px-6">
          <Pagination {...pagination} onChange={pagination.setPage} />
        </div>
      </Card>
      <PatientModal patient={details.item} open={details.open} onClose={details.close} />
    </>
  );
}
