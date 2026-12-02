import { CalendarDays } from 'lucide-react';
import { Button, PageHeader } from '../../components/common';
import { AvailabilityEditor } from '../../components/doctor/AvailabilityEditor';
import { useAuth } from '../../hooks/useAuth';

/** The doctor's own working days, hours, slot length, breaks and blocked dates. */
export default function ManageAvailabilityPage() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader
        title="Manage availability"
        description="Set when patients can book you. Times are in Sri Lanka time (Asia/Colombo)."
        actions={
          <Button to="/doctor/schedule" variant="outline" icon={CalendarDays}>
            View schedule
          </Button>
        }
      />
      <AvailabilityEditor doctorId={user.doctorId} />
    </>
  );
}
