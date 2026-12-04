import { useMemo, useState } from 'react';
import { CalendarCheck, CalendarPlus, CalendarX2, Eye, RefreshCw, RotateCcw } from 'lucide-react';
import {
  AppointmentCard,
  AppointmentDetailsModal,
  CancelAppointmentDialog,
  RescheduleModal,
} from '../../components/appointments/AppointmentParts';
import { useDialog } from '../../components/doctor/appointmentHelpers';
import { Button, Card, EmptyState, ErrorState, PageHeader, Pagination, SkeletonCards, Tabs } from '../../components/common';
import { patientApi } from '../../services/api';
import { usePagination } from '../../hooks/usePagination';
import { useSoapQuery } from '../../hooks/useSoapQuery';

/**
 * Upcoming appointments of the patient (SOAP: GetPatientAppointments) with
 * cancel (CancelAppointment) and reschedule (UpdateAppointment) actions.
 */
export default function MyAppointmentsPage() {
  const upcoming = useSoapQuery(() => patientApi.upcomingAppointments(), []);
  const [filter, setFilter] = useState('ALL');
  const details = useDialog();
  const cancel = useDialog();
  const reschedule = useDialog();

  const all = useMemo(() => upcoming.data?.appointments || [], [upcoming.data]);
  const list = useMemo(() => (filter === 'ALL' ? all : all.filter((item) => item.status === filter)), [all, filter]);
  const pagination = usePagination(list, 9);
  const reload = () => upcoming.refetch();

  const actionsFor = (appointment) => (
    <>
      <Button size="sm" variant="outline" icon={Eye} onClick={() => details.show(appointment)}>
        Details
      </Button>
      <Button
        size="sm"
        variant="subtle"
        icon={RotateCcw}
        className="border border-primary-300 hover:border-primary-400"
        onClick={() => reschedule.show(appointment)}
      >
        Reschedule
      </Button>
      <Button size="sm" variant="dangerOutline" icon={CalendarX2} onClick={() => cancel.show(appointment)}>
        Cancel
      </Button>
    </>
  );

  return (
    <>
      <PageHeader
        title="My appointments"
        description="Your pending requests and confirmed visits. Past and closed appointments are in your history."
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} onClick={() => upcoming.refetch({ silent: false })}>
              Refresh
            </Button>
            <Button to="/patient/book" icon={CalendarPlus}>
              Book appointment
            </Button>
          </>
        }
      />

      <Tabs
        className="mb-5"
        value={filter}
        onChange={setFilter}
        tabs={[
          { value: 'ALL', label: 'All upcoming', count: all.length },
          { value: 'PENDING', label: 'Pending', count: all.filter((item) => item.status === 'PENDING').length },
          { value: 'CONFIRMED', label: 'Confirmed', count: all.filter((item) => item.status === 'CONFIRMED').length },
        ]}
      />

      {upcoming.loading ? (
        <SkeletonCards count={6} className="xl:grid-cols-2 2xl:grid-cols-3" />
      ) : upcoming.error ? (
        <Card>
          <ErrorState error={upcoming.error} onRetry={upcoming.refetch} title="Your appointments could not be loaded" />
        </Card>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarCheck}
            title={filter === 'ALL' ? 'No upcoming appointments' : `No ${filter.toLowerCase()} appointments`}
            description="Book a visit with one of our specialists - it takes less than a minute."
            action={
              <Button to="/patient/book" icon={CalendarPlus}>
                Book appointment
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-3">
            {pagination.pageItems.map((appointment) => (
              <AppointmentCard
                key={appointment.appointmentId}
                appointment={appointment}
                perspective="patient"
                onOpen={() => details.show(appointment)}
                actions={actionsFor(appointment)}
              />
            ))}
          </div>
          <Pagination {...pagination} onChange={pagination.setPage} />
        </>
      )}

      <AppointmentDetailsModal
        appointment={details.item}
        open={details.open}
        onClose={details.close}
        perspective="patient"
        footer={
          details.item ? (
            <>
              <Button
                variant="dangerOutline"
                icon={CalendarX2}
                onClick={() => {
                  details.close();
                  cancel.show(details.item);
                }}
              >
                Cancel appointment
              </Button>
              <Button
                icon={RotateCcw}
                onClick={() => {
                  details.close();
                  reschedule.show(details.item);
                }}
              >
                Reschedule
              </Button>
            </>
          ) : null
        }
      />
      <CancelAppointmentDialog appointment={cancel.item} open={cancel.open} onClose={cancel.close} onDone={reload} />
      <RescheduleModal appointment={reschedule.item} open={reschedule.open} onClose={reschedule.close} onDone={reload} />
    </>
  );
}
