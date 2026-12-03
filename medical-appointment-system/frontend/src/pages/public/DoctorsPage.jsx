import { useLocation } from 'react-router-dom';
import { DoctorDirectory } from '../../components/doctors/DoctorDirectory';

/** Public doctor directory (SOAP: SearchDoctors, GetSpecializations). */
export default function DoctorsPage() {
  const location = useLocation();

  return (
    <>
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-br from-primary-50 via-white to-secondary-50">
        <div className="pointer-events-none absolute inset-0 bg-[url('/images/medical-pattern.svg')] bg-[length:200px_200px] opacity-[0.06]" aria-hidden="true" />
        <div className="pointer-events-none absolute -top-24 right-10 h-80 w-80 rounded-full bg-secondary-200/50 blur-3xl" aria-hidden="true" />
        <img src="/images/colombo-skyline.svg" alt="" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full object-cover object-bottom opacity-75 select-none sm:h-56 lg:h-64" />
        <div className="container-page relative pt-14 pb-44 sm:pb-60 lg:pb-64">
          <p className="text-sm font-semibold tracking-wide text-secondary-700 uppercase">Our doctors</p>
          <h1 className="mt-2 text-3xl font-extrabold sm:text-5xl">Find the right doctor for you</h1>
          <p className="mt-3 max-w-2xl text-base text-muted">
            Search by name or specialization, compare experience and consultation fees, then book a free time slot online.
          </p>
        </div>
      </section>
      <section className="container-page py-10">
        <DoctorDirectory key={location.state?.navSearchKey || 'default'} />
      </section>
    </>
  );
}
