import { useState } from 'react';
import { CalendarCheck, CircleCheck, CircleX, Download, RefreshCw, UserX } from 'lucide-react';
import { ColumnChart, HorizontalBarChart, SERIES_TEAL, StatusDonut } from '../../components/charts/Charts';
import { Button, Card, CardHeader, ErrorState, Input, PageHeader, SkeletonRows, StatCard, Tabs } from '../../components/common';
import { adminApi } from '../../services/api';
import { useSoapQuery } from '../../hooks/useSoapQuery';
import { APPOINTMENT_STATUS } from '../../utils/constants';
import { addDays, formatDate, formatNumber, todayInZone } from '../../utils/format';

const PRESETS = [
  { value: 'default', label: 'Last 6 months' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'year', label: 'This year' },
  { value: 'custom', label: 'Custom' },
];

function rangeFor(preset, custom) {
  const today = todayInZone();
  if (preset === '30d') return { dateFrom: addDays(today, -29), dateTo: today };
  if (preset === 'year') return { dateFrom: `${today.slice(0, 4)}-01-01`, dateTo: `${today.slice(0, 4)}-12-31` };
  if (preset === 'custom') return custom;
  return {};
}

/** Builds a CSV file of every breakdown and lets the browser download it. */
function downloadCsv(data, range) {
  const lines = [['Section', 'Label', 'Appointments']];
  const add = (section, rows, label = (row) => row.label) => rows.forEach((row) => lines.push([section, label(row), row.count]));
  add('Monthly bookings', data.monthlyBookings);
  add('Status', data.statusBreakdown, (row) => APPOINTMENT_STATUS[row.label]?.label || row.label);
  add('Specialization', data.bySpecialization);
  add('Doctor', data.byDoctor);
  add('Weekday', data.byWeekday);
  lines.push([], ['Completion rate (%)', '', data.completionRate], ['Cancellation rate (%)', '', data.cancellationRate], ['No-show rate (%)', '', data.noShowRate]);
  const csv = lines.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `appointment-analytics${range.dateFrom ? `-${range.dateFrom}_${range.dateTo || 'today'}` : ''}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Appointment analytics for a date range (SOAP: GetAppointmentAnalytics). */
export default function ReportsPage() {
  const [preset, setPreset] = useState('default');
  const [custom, setCustom] = useState({ dateFrom: addDays(todayInZone(), -89), dateTo: todayInZone() });
  const range = rangeFor(preset, custom);
  const invalid = preset === 'custom' && (!custom.dateFrom || !custom.dateTo || custom.dateFrom > custom.dateTo);

  const analytics = useSoapQuery(() => adminApi.analytics(range), [preset, range.dateFrom, range.dateTo], { enabled: !invalid });
  const data = analytics.data;
  const loading = analytics.loading;
  const rangeLabel = range.dateFrom ? `${formatDate(range.dateFrom, 'short')} - ${formatDate(range.dateTo, 'short')}` : 'All appointments; monthly chart shows the last 6 months';

  return (
    <>
      <PageHeader
        title="Reports & analytics"
        description="Booking trends, outcomes and workload across the hospital."
        actions={
          <>
            <Button variant="outline" icon={RefreshCw} onClick={() => analytics.refetch({ silent: false })} disabled={invalid}>
              Refresh
            </Button>
            <Button icon={Download} disabled={!data || loading} onClick={() => downloadCsv(data, range)}>
              Export CSV
            </Button>
          </>
        }
      />

      <Card className="mb-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <Tabs value={preset} onChange={setPreset} tabs={PRESETS} />
            <p className="mt-2 text-xs text-muted">{rangeLabel}</p>
          </div>
          {preset === 'custom' ? (
            <div className="grid grid-cols-2 gap-3 sm:w-96">
              <Input
                type="date"
                label="From"
                value={custom.dateFrom}
                max={custom.dateTo}
                onChange={(event) => setCustom((current) => ({ ...current, dateFrom: event.target.value }))}
              />
              <Input
                type="date"
                label="To"
                value={custom.dateTo}
                min={custom.dateFrom}
                error={invalid ? 'End must be after start' : undefined}
                onChange={(event) => setCustom((current) => ({ ...current, dateTo: event.target.value }))}
              />
            </div>
          ) : null}
        </div>
      </Card>

      {analytics.error ? (
        <Card>
          <ErrorState error={analytics.error} onRetry={analytics.refetch} title="The report could not be generated" />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Appointments" value={formatNumber(data?.totalAppointments)} icon={CalendarCheck} tone="blue" loading={loading || invalid} />
            <StatCard label="Completion rate" value={`${data?.completionRate ?? 0}%`} icon={CircleCheck} tone="green" loading={loading || invalid} hint="Completed of all appointments" />
            <StatCard
              label="Cancellation rate"
              value={`${data?.cancellationRate ?? 0}%`}
              icon={CircleX}
              tone="violet"
              loading={loading || invalid}
              hint="Cancelled or rejected"
            />
            <StatCard label="No-show rate" value={`${data?.noShowRate ?? 0}%`} icon={UserX} tone="amber" loading={loading || invalid} hint="Patients who did not attend" />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-5">
            <Card className="xl:col-span-3">
              <CardHeader title="Monthly bookings" description="Appointments per month (by appointment date)" />
              {loading || !data ? <SkeletonRows rows={4} /> : <ColumnChart data={data.monthlyBookings} valueLabel="Appointments" caption="Monthly bookings" />}
            </Card>
            <Card className="xl:col-span-2">
              <CardHeader title="Outcome by status" description="Share of appointments in each state" />
              {loading || !data ? <SkeletonRows rows={4} /> : <StatusDonut data={data.statusBreakdown} />}
            </Card>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader title="By specialization" description="Most requested departments" />
              {loading || !data ? <SkeletonRows rows={4} /> : <HorizontalBarChart data={data.bySpecialization} valueLabel="Appointments" caption="Appointments by specialization" />}
            </Card>
            <Card>
              <CardHeader title="Busiest doctors" description="Top 8 by number of appointments" />
              {loading || !data ? (
                <SkeletonRows rows={4} />
              ) : (
                <HorizontalBarChart data={data.byDoctor} valueLabel="Appointments" color={SERIES_TEAL} caption="Appointments by doctor" />
              )}
            </Card>
          </div>

          <Card className="mt-6">
            <CardHeader title="By day of the week" description="When patients book their visits" />
            {loading || !data ? <SkeletonRows rows={3} /> : <ColumnChart data={data.byWeekday} valueLabel="Appointments" height={240} caption="Appointments by weekday" />}
          </Card>
        </>
      )}
    </>
  );
}
