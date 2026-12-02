import { useMemo, useState } from 'react';
import { History, NotebookPen, RefreshCw } from 'lucide-react';
import { Button, Card, DataTable, Input, PageHeader, Pagination, SearchInput, StatusBadge, Tabs } from '../../components/common';
import { PatientCell } from '../../components/doctor/AppointmentActions';
import { useAppointmentWorkflow } from '../../components/doctor/AppointmentWorkflow';
import { byStartDescending, CLOSED_STATUSES, hasEnded } from '../../components/doctor/appointmentHelpers';
import { appointmentApi } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { formatDate, formatTimeRange } from '../../utils/format';

const FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'NO_SHOW', label: 'No-show' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'REJECTED', label: 'Rejected' },
];

/** Closed and past appointments of the doctor with filters (SOAP: GetAppointmentsByDoctor). */
export default function DoctorHistoryPage() {
  const [status, setStatus] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [query, setQuery] = useState('');
  const search = useDebounce(query.trim().toLowerCase(), 200);

  const appointments = useSoapQuery(
    () => appointmentApi.byDoctor({ dateFrom, dateTo }),
    [dateFrom, dateTo],
  );
  const workflow = useAppointmentWorkflow(() => appointments.refetch());

  const history = useMemo(
    () =>
      (appointments.data?.appointments || [])
        .filter((item) => CLOSED_STATUSES.includes(item.status) || hasEnded(item))
        .sort(byStartDescending),
    [appointments.data],
  );
  const rows = useMemo(
    () =>
      history
        .filter((item) => status === 'ALL' || item.status === status)
        .filter(
          (item) =>
            !search ||
            [item.patientName, item.reason, item.appointmentId, item.doctorNotes].some((value) => (value || '').toLowerCase().includes(search)),
        ),
    [history, status, search],
  );
  const pagination = usePagination(rows, 12);

  const columns = [
    { key: 'patient', header: 'Patient', render: (row) => <PatientCell appointment={row} /> },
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
      key: 'reason',
      header: 'Reason',
      hideBelow: 'lg',
      render: (row) => (
        <div className="max-w-[16rem]">
          <span className="line-clamp-1 text-slate-600">{row.reason || '-'}</span>
          {row.doctorNotes ? (
            <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-secondary-700">
              <NotebookPen className="h-3.5 w-3.5" aria-hidden="true" /> Notes recorded
            </span>
          ) : null}
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (row) => <div className="flex justify-end gap-2">{workflow.actionsFor(row)}</div>,
    },
  ];

  const countOf = (value) => (value === 'ALL' ? history.length : history.filter((item) => item.status === value).length);
  const hasFilters = dateFrom || dateTo || query || status !== 'ALL';

  return (
    <>
      <PageHeader
        title="Appointment history"
        description="Every closed appointment and every visit whose time has passed."
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={() => appointments.refetch({ silent: false })}>
            Refresh
          </Button>
        }
      />

      <Card padded={false}>
        <div className="space-y-3 border-b border-line px-5 py-4 sm:px-6">
          <Tabs value={status} onChange={setStatus} tabs={FILTERS.map((item) => ({ ...item, count: countOf(item.value) }))} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <SearchInput value={query} onChange={setQuery} placeholder="Search patient, reason or notes" className="sm:col-span-2 lg:col-span-1" />
            <Input type="date" aria-label="From date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} />
            <Input type="date" aria-label="To date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} />
            <Button
              variant="ghost"
              disabled={!hasFilters}
              onClick={() => {
                setStatus('ALL');
                setDateFrom('');
                setDateTo('');
                setQuery('');
              }}
            >
              Clear filters
            </Button>
          </div>
        </div>
        <DataTable
          caption="Appointment history"
          columns={columns}
          rows={pagination.pageItems}
          rowKey={(row) => row.appointmentId}
          loading={appointments.loading}
          error={appointments.error}
          onRetry={appointments.refetch}
          onRowClick={workflow.open}
          emptyIcon={History}
          emptyTitle="No appointments found"
          emptyDescription={hasFilters ? 'Try other filters.' : 'Completed and closed appointments appear here.'}
        />
        <div className="px-5 pb-5 sm:px-6">
          <Pagination {...pagination} onChange={pagination.setPage} />
        </div>
      </Card>

      {workflow.dialogs}
    </>
  );
}
