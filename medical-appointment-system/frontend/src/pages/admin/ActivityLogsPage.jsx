import { useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { Avatar, Badge, Button, Card, DataTable, PageHeader, Pagination, SearchInput, Select } from '../../components/common';
import { adminApi } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { ROLE_LABELS } from '../../utils/constants';
import { formatDateTime, timeAgo, titleCase } from '../../utils/format';

/** Audit actions written by the backend (logActivity). */
const ACTIONS = [
  'USER_LOGIN',
  'PATIENT_REGISTERED',
  'PROFILE_UPDATED',
  'APPOINTMENT_BOOKED',
  'APPOINTMENT_CONFIRMED',
  'APPOINTMENT_REJECTED',
  'APPOINTMENT_CANCELLED',
  'APPOINTMENT_COMPLETED',
  'APPOINTMENT_NO_SHOW',
  'APPOINTMENT_RESCHEDULED',
  'APPOINTMENT_UPDATED',
  'AVAILABILITY_UPDATED',
  'DATE_BLOCKED',
  'DATE_UNBLOCKED',
  'DOCTOR_CREATED',
  'DOCTOR_UPDATED',
  'DOCTOR_DEACTIVATED',
  'DOCTOR_REACTIVATED',
  'PATIENT_UPDATED',
  'PATIENT_DEACTIVATED',
  'PATIENT_REACTIVATED',
  'SPECIALIZATION_ADDED',
  'SPECIALIZATION_UPDATED',
  'SPECIALIZATION_DELETED',
  'SETTINGS_UPDATED',
  'CONTACT_MESSAGE',
];

const toneOf = (action) => {
  if (/CANCELLED|REJECTED|DEACTIVATED|DELETED|NO_SHOW/.test(action)) return 'red';
  if (/CONFIRMED|COMPLETED|REACTIVATED|REGISTERED|CREATED|ADDED/.test(action)) return 'green';
  if (/BOOKED|RESCHEDULED/.test(action)) return 'blue';
  if (/LOGIN/.test(action)) return 'slate';
  return 'amber';
};

/** System audit trail (SOAP: GetSystemActivityLogs). */
export default function ActivityLogsPage() {
  const [action, setAction] = useState('');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState('200');
  const search = useDebounce(query.trim());
  const logs = useSoapQuery(() => adminApi.activityLogs({ action, query: search, limit: Number(limit) }), [action, search, limit]);
  const pagination = usePagination(logs.data?.logs || [], 20);

  const columns = [
    {
      key: 'when',
      header: 'When',
      render: (row) => (
        <div className="whitespace-nowrap" title={formatDateTime(row.timestamp)}>
          <p className="text-ink">{timeAgo(row.timestamp)}</p>
          <p className="text-xs text-muted">{formatDateTime(row.timestamp)}</p>
        </div>
      ),
    },
    {
      key: 'user',
      header: 'User',
      hideBelow: 'md',
      render: (row) =>
        row.userName ? (
          <div className="flex items-center gap-2.5">
            <Avatar name={row.userName} size="xs" />
            <div className="min-w-0">
              <p className="truncate text-ink">{row.userName}</p>
              <p className="text-xs text-muted">{ROLE_LABELS[row.userRole] || row.userRole || ''}</p>
            </div>
          </div>
        ) : (
          <span className="text-xs text-muted">Visitor / system</span>
        ),
    },
    { key: 'action', header: 'Action', render: (row) => <Badge tone={toneOf(row.action)}>{titleCase(row.action)}</Badge> },
    { key: 'description', header: 'Description', render: (row) => <span className="line-clamp-2 min-w-[14rem] text-slate-600">{row.description}</span> },
  ];

  return (
    <>
      <PageHeader
        title="Activity logs"
        description="An audit trail of sign-ins, bookings and administrative changes, newest first."
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={() => logs.refetch({ silent: false })}>
            Refresh
          </Button>
        }
      />
      <Card padded={false}>
        <div className="grid gap-3 border-b border-line px-5 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,0.8fr)] sm:px-6">
          <SearchInput value={query} onChange={setQuery} placeholder="Search description or user" />
          <Select
            aria-label="Action"
            placeholder="All actions"
            options={ACTIONS.map((value) => ({ value, label: titleCase(value) }))}
            value={action}
            onChange={(event) => setAction(event.target.value)}
          />
          <Select
            aria-label="Number of entries"
            options={['50', '200', '500'].map((value) => ({ value, label: `Latest ${value}` }))}
            value={limit}
            onChange={(event) => setLimit(event.target.value)}
          />
        </div>
        <DataTable
          caption="Activity logs"
          columns={columns}
          rows={pagination.pageItems}
          rowKey={(row) => row.logId}
          loading={logs.loading}
          error={logs.error}
          onRetry={logs.refetch}
          emptyIcon={Activity}
          emptyTitle="No log entries"
          emptyDescription={action || query ? 'Try other filters.' : 'Activity appears here as people use the system.'}
        />
        <div className="px-5 pb-5 sm:px-6">
          <Pagination {...pagination} onChange={pagination.setPage} />
        </div>
      </Card>
    </>
  );
}
