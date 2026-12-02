import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { DoctorCard } from './DoctorCard';
import { Button, EmptyState, ErrorState, Pagination, SearchInput, Select, SkeletonCards } from '../common';
import { doctorApi, supportApi } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { useSoapQuery } from '../../hooks/useSoapQuery';

/**
 * Searchable, filterable grid of doctors (SOAP: SearchDoctors + GetSpecializations).
 * The search text and specialization live in the URL (?q=...&specialization=...),
 * so results can be linked to and survive a page reload.
 *
 * `profilePath(doctor)` builds the link of each "View profile" button.
 */
export function DoctorDirectory({ profilePath = (doctor) => `/doctors/${doctor.doctorId}`, pageSize = 9 }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const specializationId = searchParams.get('specialization') || '';
  const debouncedQuery = useDebounce(query.trim());

  // Keep the URL in step with the search box (without adding history entries).
  useEffect(() => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (debouncedQuery) next.set('q', debouncedQuery);
        else next.delete('q');
        return next;
      },
      { replace: true },
    );
  }, [debouncedQuery, setSearchParams]);

  const setSpecialization = (value) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set('specialization', value);
        else next.delete('specialization');
        return next;
      },
      { replace: true },
    );
  };

  const specializations = useSoapQuery(() => supportApi.specializations(), []);
  const doctors = useSoapQuery(
    () => doctorApi.search({ query: debouncedQuery, specializationId }),
    [debouncedQuery, specializationId],
  );
  const list = doctors.data?.doctors || [];
  const pagination = usePagination(list, pageSize);
  const hasFilters = Boolean(query || specializationId);

  const clearFilters = () => {
    setQuery('');
    setSearchParams({}, { replace: true });
  };

  return (
    <div>
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 shadow-card sm:flex-row sm:items-center">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by doctor name, qualification or specialization"
          label="Search doctors"
          className="flex-1"
        />
        <Select
          aria-label="Filter by specialization"
          value={specializationId}
          onChange={(event) => setSpecialization(event.target.value)}
          placeholder="All specializations"
          options={(specializations.data?.specializations || []).map((item) => ({
            value: item.specializationId,
            label: `${item.name} (${item.doctorCount ?? 0})`,
          }))}
          wrapperClassName="sm:w-64"
        />
        {hasFilters ? (
          <Button variant="ghost" onClick={clearFilters}>
            Clear
          </Button>
        ) : null}
      </div>

      <p className="mt-5 mb-4 text-sm text-muted" aria-live="polite">
        {doctors.loading ? 'Searching doctors...' : `${list.length} doctor${list.length === 1 ? '' : 's'} found`}
      </p>

      {doctors.loading ? (
        <SkeletonCards count={6} />
      ) : doctors.error ? (
        <ErrorState error={doctors.error} onRetry={doctors.refetch} title="The doctors could not be loaded" />
      ) : list.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No doctors match your search"
          description="Try a different name or choose another specialization."
          action={hasFilters ? <Button variant="outline" onClick={clearFilters}>Show all doctors</Button> : null}
        />
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {pagination.pageItems.map((doctor) => (
              <DoctorCard key={doctor.doctorId} doctor={doctor} profileTo={profilePath(doctor)} />
            ))}
          </div>
          <Pagination {...pagination} onChange={pagination.setPage} />
        </>
      )}
    </div>
  );
}
