import { DoctorDirectory } from '../../components/doctors/DoctorDirectory';

/** Public doctor directory (SOAP: SearchDoctors, GetSpecializations). */
export default function DoctorsPage() {
  return (
    <>
      <section className="border-b border-line bg-gradient-to-b from-primary-50 to-white">
        <div className="container-page py-12">
          <p className="text-sm font-semibold tracking-wide text-secondary-700 uppercase">Our doctors</p>
          <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Find the right doctor for you</h1>
          <p className="mt-3 max-w-2xl text-base text-muted">
            Search by name or specialization, compare experience and consultation fees, then book a free time slot online.
          </p>
        </div>
      </section>
      <section className="container-page py-10">
        <DoctorDirectory />
      </section>
    </>
  );
}
