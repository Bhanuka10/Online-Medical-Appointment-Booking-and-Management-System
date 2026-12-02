import { useMemo, useState } from 'react';
import { ClipboardList, RefreshCw } from 'lucide-react';
import { Avatar, Button, Card, DataTable, Input, PageHeader, Pagination, SearchInput, Select, StatusBadge, Tabs } from '../../components/common';
import { useAppointmentWorkflow } from '../../components/doctor/AppointmentWorkflow';
import { byStartDescending } from '../../components/doctor/appointmentHelpers';
import { adminApi, appointmentApi } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { APPOINTMENT_STATUS_OPTIONS } from '../../utils/constants';
import { formatDate, formatDateTime, formatTimeRange } from '../../utils/format';

const QUICK_STATUSES = [
  { value: '', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

/** Every appointment in the system with filters and actions (SOAP: GetAllAppointments + the appointment operations). */
export default function ManageAppointmentsPage() {
  const [status, setStatus] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [query, setQuery] = useState('');
  const search = useDebounce(query.trim());

  const doctors = useSoapQuery(() => adminApi.doctors(), []);
  const appointments = useSoapQuery(
    () => appointmentApi.listAll({ status, doctorId, dateFrom, dateTo, query: search }),
    [status, doctorId, dateFrom, dateTo, search],
  );
  const workflow = useAppointmentWorkflow(() => appointments.refetch(), { allowReschedule: true });

  const rows = useMemo(() => [...(appointments.data?.appointments || [])].sort(byStartDescending), [appointments.data]);
  const pagination = usePagination(rows, 15);
  const hasFilters = status || doctorId || dateFrom || dateTo || query;

  const columns = [
    {
      key: 'patient',
      header: 'Patient',
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar name={row.patientName || 'Patient'} size="sm" />
          <div className="max-w-[11rem] min-w-0">
            <p className="truncate font-semibold text-ink">{row.patientName || row.patientId}</p>
            <p className="truncate text-xs text-muted">{row.appointmentId}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'doctor',
      header: 'Doctor',
      hideBelow: 'md',
      render: (row) => (
        <div className="max-w-[11rem] min-w-0">
          <p className="truncate text-ink">{row.doctorName || row.doctorId}</p>
          <p className="truncate text-xs text-muted">{row.specializationName}</p>
        </div>
      ),
    },
    {
      key: 'when',
      header: 'Date & time',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-ink">{formatDate(row.appointmentDate)}</p>
          <p className="text-xs text-muted">{formatTimeRange(row.startTime, row.endTime)}</p>
        </div>
      ),
    },
    {
      key: 'booked',
      header: 'Booked',
      hideBelow: '2xl',
      render: (row) => <span className="text-xs whitespace-nowrap text-muted">{formatDateTime(row.createdAt)}</span>,
    },
    { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      hideBelow: 'lg',
      render: (row) => <div className="flex justify-end gap-2">{workflow.actionsFor(row).slice(0, 2)}</div>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Manage appointments"
        description="Search, filter and act on every appointment. Click a row for all details and actions."
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={() => appointments.refetch({ silent: false })}>
            Refresh
          </Button>
        }
      />

      <Card padded={false}>
        <div className="space-y-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs value={QUICK_STATUSES.some((item) => item.value === status) ? status : '__other'} onChange={setStatus} tabs={QUICK_STATUSES} />
            <Select
              aria-label="Status"
              placeholder="Any status"
              options={APPOINTMENT_STATUS_OPTIONS}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              wrapperClassName="w-44"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <SearchInput value={query} onChange={setQuery} placeholder="Patient, doctor, reason or ID" />
            <Select
              aria-label="Doctor"
              placeholder="All doctors"
              options={(doctors.data?.doctors || []).map((doctor) => ({ value: doctor.doctorId, label: doctor.fullName }))}
              value={doctorId}
              onChange={(event) => setDoctorId(event.target.value)}
            />
            <Input type="date" aria-label="From date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} />
            <Input type="date" aria-label="To date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} />
            <Button
              variant="ghost"
              disabled={!hasFilters}
              onClick={() => {
                setStatus('');
                setDoctorId('');
                setDateFrom('');
                setDateTo('');
                setQuery('');
              }}
            >
              Clear
            </Button>
          </div>
        </div>
        <DataTable
          caption="Appointments"
          columns={columns}
          rows={pagination.pageItems}
          rowKey={(row) => row.appointmentId}
          loading={appointments.loading}
          error={appointments.error}
          onRetry={appointments.refetch}
          onRowClick={workflow.open}
          emptyIcon={ClipboardList}
          emptyTitle="No appointments found"
          emptyDescription={hasFilters ? 'Try other filters.' : 'Appointments appear here as soon as patients book.'}
        />
        <div className="px-5 pb-5 sm:px-6">
          <Pagination {...pagination} onChange={pagination.setPage} />
        </div>
      </Card>

      {workflow.dialogs}
    </>
  );
}
