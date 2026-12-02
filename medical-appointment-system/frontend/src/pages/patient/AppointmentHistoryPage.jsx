import { useMemo, useState } from 'react';
import { CalendarPlus, History, RefreshCw } from 'lucide-react';
import { AppointmentDetailsModal } from '../../components/appointments/AppointmentParts';
import { useDialog } from '../../components/doctor/appointmentHelpers';
import {
  Avatar,
  Button,
  Card,
  DataTable,
  PageHeader,
  Pagination,
  SearchInput,
  StatusBadge,
  Tabs,
} from '../../components/common';
import { useBookingLink } from '../../hooks/useBookingLink';
import { usePagination } from '../../hooks/usePagination';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { patientApi } from '../../services/api';
import { formatDate, formatTimeRange } from '../../utils/format';

const FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'NO_SHOW', label: 'No-show' },
];

/** Past and closed appointments (SOAP: GetPatientAppointmentHistory). */
export default function AppointmentHistoryPage() {
  const history = useSoapQuery(() => patientApi.appointmentHistory(), []);
  const bookingLink = useBookingLink();
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const details = useDialog();

  const all = useMemo(() => history.data?.appointments || [], [history.data]);
  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    return all
      .filter((item) => status === 'ALL' || item.status === status)
      .filter(
        (item) =>
          !text ||
          [item.doctorName, item.specializationName, item.reason, item.appointmentId].some((value) =>
            (value || '').toLowerCase().includes(text),
          ),
      );
  }, [all, status, query]);
  const pagination = usePagination(rows, 10);

  const columns = [
    {
      key: 'doctor',
      header: 'Doctor',
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar name={row.doctorName || 'Doctor'} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{row.doctorName || row.doctorId}</p>
            <p className="truncate text-xs text-muted">{row.specializationName}</p>
          </div>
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
      key: 'reason',
      header: 'Reason',
      hideBelow: 'lg',
      render: (row) => <span className="line-clamp-1 max-w-xs">{row.reason || '-'}</span>,
    },
    { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (row) => {
        const link = bookingLink(row.doctorId);
        return link ? (
          <Button size="sm" variant="ghost" to={link.to} onClick={(event) => event.stopPropagation()}>
            Book again
          </Button>
        ) : null;
      },
    },
  ];

  const countOf = (value) => (value === 'ALL' ? all.length : all.filter((item) => item.status === value).length);

  return (
    <>
      <PageHeader
        title="Appointment history"
        description="Completed, cancelled, rejected and missed appointments."
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={() => history.refetch({ silent: false })}>
            Refresh
          </Button>
        }
      />

      <Card padded={false}>
        <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <Tabs value={status} onChange={setStatus} tabs={FILTERS.map((item) => ({ ...item, count: countOf(item.value) }))} />
          <SearchInput value={query} onChange={setQuery} placeholder="Search doctor or reason" className="lg:w-72" />
        </div>
        <DataTable
          caption="Appointment history"
          columns={columns}
          rows={pagination.pageItems}
          rowKey={(row) => row.appointmentId}
          loading={history.loading}
          error={history.error}
          onRetry={history.refetch}
          onRowClick={details.show}
          emptyIcon={History}
          emptyTitle={all.length === 0 ? 'No past appointments yet' : 'No appointments match'}
          emptyDescription={all.length === 0 ? 'Appointments move here once they are completed or closed.' : 'Try another filter or search.'}
          emptyAction={
            all.length === 0 ? (
              <Button to="/patient/book" icon={CalendarPlus}>
                Book appointment
              </Button>
            ) : null
          }
        />
        <div className="px-5 pb-5 sm:px-6">
          <Pagination {...pagination} onChange={pagination.setPage} />
        </div>
      </Card>

      <AppointmentDetailsModal appointment={details.item} open={details.open} onClose={details.close} perspective="patient" />
    </>
  );
}
