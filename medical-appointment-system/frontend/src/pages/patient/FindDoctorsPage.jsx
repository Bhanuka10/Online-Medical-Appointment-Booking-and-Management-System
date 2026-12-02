import { CalendarPlus } from 'lucide-react';
import { Button, PageHeader } from '../../components/common';
import { DoctorDirectory } from '../../components/doctors/DoctorDirectory';

/** Doctor directory inside the patient dashboard (SOAP: SearchDoctors, GetSpecializations). */
export default function FindDoctorsPage() {
  return (
    <>
      <PageHeader
        title="Find doctors"
        description="Search by name or specialization, then book a free time slot."
        actions={
          <Button to="/patient/book" variant="outline" icon={CalendarPlus}>
            Go to booking
          </Button>
        }
      />
      <DoctorDirectory />
    </>
  );
}
