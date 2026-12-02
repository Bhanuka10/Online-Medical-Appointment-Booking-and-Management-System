import { EmptyState, ErrorState, SkeletonRows } from './Display';
import { cn } from '../../utils/format';

/**
 * Responsive data table.
 *
 *   <DataTable
 *     columns={[
 *       { key: 'name', header: 'Patient', render: (row) => <strong>{row.fullName}</strong> },
 *       { key: 'email', header: 'Email', hideBelow: 'md' },       // hidden on small screens
 *       { key: 'actions', header: '', align: 'right', render: (row) => <Button ...> },
 *     ]}
 *     rows={pageItems} rowKey={(row) => row.patientId}
 *     loading={loading} error={error} onRetry={refetch}
 *     emptyTitle="No patients found" emptyDescription="Try a different search."
 *     onRowClick={(row) => open(row)}
 *   />
 *
 * Wide tables scroll horizontally inside their card on small screens.
 */
const HIDE = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell', xl: 'hidden xl:table-cell', '2xl': 'hidden 2xl:table-cell' };
const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' };

export function DataTable({
  columns,
  rows = [],
  rowKey,
  loading = false,
  error = null,
  onRetry,
  onRowClick,
  emptyIcon,
  emptyTitle = 'Nothing to show yet',
  emptyDescription,
  emptyAction,
  caption,
  className,
}) {
  if (loading) return <SkeletonRows rows={6} className={cn('px-5', className)} />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (rows.length === 0) {
    return <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  return (
    <div className={cn('scroll-slim overflow-x-auto', className)}>
      <table className="w-full min-w-[36rem] border-collapse text-sm">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr className="border-b border-line bg-slate-50/70">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'px-5 py-3 text-xs font-semibold tracking-wide whitespace-nowrap text-muted uppercase',
                  ALIGN[column.align || 'left'],
                  column.hideBelow && HIDE[column.hideBelow],
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row, index) => (
            <tr
              key={rowKey ? rowKey(row) : index}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn('transition-colors', onRowClick ? 'cursor-pointer hover:bg-primary-50/40' : 'hover:bg-slate-50/60')}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    'px-5 py-3.5 align-middle text-slate-700',
                    ALIGN[column.align || 'left'],
                    column.hideBelow && HIDE[column.hideBelow],
                    column.className,
                  )}
                >
                  {column.render ? column.render(row) : (row[column.key] ?? '-')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
