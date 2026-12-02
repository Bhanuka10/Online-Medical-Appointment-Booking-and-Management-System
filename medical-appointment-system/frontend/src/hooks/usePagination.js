import { useEffect, useMemo, useState } from 'react';

/**
 * Client-side pagination for a list that is already in memory.
 *
 *   const { pageItems, page, pageCount, setPage, total, from, to } = usePagination(rows, 10);
 *   <Pagination page={page} pageCount={pageCount} onChange={setPage} total={total} from={from} to={to} />
 */
export function usePagination(items = [], pageSize = 10) {
  const [page, setPage] = useState(1);
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  // Filtering can shrink the list below the current page.
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const pageItems = useMemo(() => items.slice((page - 1) * pageSize, page * pageSize), [items, page, pageSize]);

  return {
    page,
    pageCount,
    pageItems,
    setPage,
    total,
    from: total === 0 ? 0 : (page - 1) * pageSize + 1,
    to: Math.min(page * pageSize, total),
  };
}
