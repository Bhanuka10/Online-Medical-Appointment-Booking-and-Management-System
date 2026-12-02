import { useMemo } from 'react';
import { Hourglass, Inbox, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, CardHeader, DataTable, PageHeader, Pagination } from '../../components/common';
import { PatientCell } from '../../components/doctor/AppointmentActions';
import { useAppointmentWorkflow } from '../../components/doctor/AppointmentWorkflow';
import { byStartAscending, hasEnded } from '../../components/doctor/appointmentHelpers';
import { appointmentApi } from '../../services/api';
import { usePagination } from '../../hooks/usePagination';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { formatDate, formatTimeRange, relativeDay, timeAgo } from '../../utils/format';

/** Pending booking requests to accept or reject (SOAP: GetAppointmentsByDoctor, ConfirmAppointment, RejectAppointment). */
export default function AppointmentRequestsPage() {
  const pending = useSoapQuery(() => appointmentApi.byDoctor({ status: 'PENDING' }), []);
  const workflow = useAppointmentWorkflow(() => pending.refetch());

  const { open, expired } = useMemo(() => {
    const all = [...(pending.data?.appointments || [])].sort(byStartAscending);
    return { open: all.filter((item) => !hasEnded(item)), expired: all.filter(hasEnded) };
  }, [pending.data]);
  const pagination = usePagination(open, 10);

  const columns = [
    {
      key: 'patient',
      header: 'Patient',
      render: (row) => <PatientCell appointment={row} />,
    },
    {
      key: 'when',
      header: 'Requested slot',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="font-medium text-ink">{relativeDay(row.appointmentDate)}</p>
          <p className="text-xs text-muted">{formatTimeRange(row.startTime, row.endTime)}</p>
        </div>
      ),
    },
    {
      key: 'reason',
      header: 'Reason for visit',
      hideBelow: 'lg',
      render: (row) => <span className="line-clamp-2 max-w-xs text-slate-600">{row.reason || '-'}</span>,
    },
    {
      key: 'received',
      header: 'Received',
      hideBelow: 'md',
      render: (row) => <span className="text-xs whitespace-nowrap text-muted">{timeAgo(row.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (row) => <div className="flex justify-end gap-2">{workflow.actionsFor(row)}</div>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Appointment requests"
        description="Patients are notified as soon as you confirm or reject a request."
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={() => pending.refetch({ silent: false })}>
            Refresh
          </Button>
        }
      />

      <Card padded={false}>
        <CardHeader
          className="mb-0 px-5 pt-5 pb-4 sm:px-6"
          title="Waiting for your decision"
          description={pending.loading ? 'Loading...' : `${open.length} request${open.length === 1 ? '' : 's'}, soonest first`}
          action={open.length ? <Badge tone="amber" dot>{open.length} pending</Badge> : null}
        />
        <DataTable
          caption="Pending appointment requests"
          columns={columns}
          rows={pagination.pageItems}
          rowKey={(row) => row.appointmentId}
          loading={pending.loading}
          error={pending.error}
          onRetry={pending.refetch}
          onRowClick={workflow.open}
          emptyIcon={Inbox}
          emptyTitle="You are all caught up"
          emptyDescription="New booking requests from patients will appear here."
        />
        <div className="px-5 pb-5 sm:px-6">
          <Pagination {...pagination} onChange={pagination.setPage} />
        </div>
      </Card>

      {expired.length > 0 ? (
        <Card className="mt-6">
          <CardHeader
            title="Expired requests"
            description="These times have passed without a decision. They can no longer be confirmed - reject them to close them."
          />
          <ul className="divide-y divide-line">
            {expired.map((appointment) => (
              <li key={appointment.appointmentId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <PatientCell
                  appointment={appointment}
                  detail={`${formatDate(appointment.appointmentDate)}, ${formatTimeRange(appointment.startTime, appointment.endTime)}`}
                />
                <div className="flex items-center gap-2">
                  <Badge tone="slate">
                    <Hourglass className="h-3 w-3" aria-hidden="true" /> Expired
                  </Badge>
                  {workflow.actionsFor(appointment)}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {workflow.dialogs}
    </>
  );
}
