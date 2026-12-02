import { ArrowLeft, Home, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/common';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[url('/images/medical-pattern.svg')] bg-[length:200px_200px] opacity-[0.05]" aria-hidden="true" />
      <img src="/images/tea-hills.svg" alt="" aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full object-cover object-bottom opacity-80 select-none" />
      <div className="container-page relative flex min-h-[60vh] flex-col items-center justify-center pt-16 pb-48 text-center">
      <p className="font-display text-7xl font-extrabold text-primary-600 sm:text-8xl">404</p>
      <h1 className="mt-4 text-2xl font-bold sm:text-3xl">We could not find that page</h1>
      <p className="mt-2 max-w-md text-muted">The link may be broken or the page may have moved. Let us get you back on track.</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button variant="outline" icon={ArrowLeft} onClick={() => navigate(-1)}>
          Go back
        </Button>
        <Button to="/" icon={Home}>
          Home page
        </Button>
        <Button to="/doctors" variant="subtle" icon={Search}>
          Find a doctor
        </Button>
      </div>
      </div>
    </section>
  );
}
