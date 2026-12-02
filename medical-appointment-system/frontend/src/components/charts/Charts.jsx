/**
 * Chart components (Recharts) with one shared visual language:
 *   - thin bars (max 24px) with a rounded data end, growing from one baseline
 *   - hairline, solid, recessive gridlines; axis text in the secondary ink
 *   - one hue per single-series chart (no legend needed: the card title names it)
 *   - a hover tooltip on every chart, and a screen-reader table with the same data
 *   - status colours come from STATUS_CHART_COLORS and always carry a text label
 *
 *   <ColumnChart data={[{ label: 'Jul 2026', count: 12 }]} valueLabel="Appointments" />
 *   <HorizontalBarChart data={[{ label: 'Cardiology', count: 9 }]} valueLabel="Appointments" />
 *   <StatusDonut data={[{ label: 'PENDING', count: 5 }, ...]} />
 */
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EmptyState } from '../common';
import { BarChart3 } from 'lucide-react';
import { APPOINTMENT_STATUS, STATUS_CHART_COLORS, STATUS_CHART_ORDER } from '../../utils/constants';
import { formatNumber } from '../../utils/format';

const INK_SECONDARY = '#64748b';
const GRIDLINE = '#e8edf3';
const BASELINE = '#cbd5e1';
export const SERIES_BLUE = '#2563eb';
export const SERIES_TEAL = '#0d9488';

const axisTick = { fill: INK_SECONDARY, fontSize: 13 };

function ChartTooltip({ active, payload, label, valueLabel }) {
  if (!active || !payload?.length) return null;
  const entry = payload[0];
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-raised">
      <p className="font-semibold text-ink">{entry.payload.fullLabel || label || entry.name}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-slate-600">
        <span className="h-2 w-2 rounded-full" style={{ background: entry.payload.fill || entry.color }} aria-hidden="true" />
        {valueLabel}: <span className="font-semibold text-ink">{formatNumber(entry.value)}</span>
      </p>
    </div>
  );
}

/** The same numbers as a table, for screen readers. */
function DataTableForScreenReaders({ data, caption, valueLabel }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Category</th>
          <th scope="col">{valueLabel}</th>
        </tr>
      </thead>
      <tbody>
        {data.map((item) => (
          <tr key={item.label}>
            <th scope="row">{item.fullLabel || item.label}</th>
            <td>{item.count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const isEmpty = (data) => !data || data.length === 0 || data.every((item) => !item.count);

function NoData({ height }) {
  return (
    <div style={{ height }} className="flex items-center justify-center">
      <EmptyState icon={BarChart3} title="No data yet" description="Figures appear here once there are appointments." className="py-4" />
    </div>
  );
}

/** Vertical bars for a single series over ordered categories (months, weekdays). */
export function ColumnChart({ data = [], valueLabel = 'Count', color = SERIES_BLUE, height = 280, caption }) {
  if (isEmpty(data)) return <NoData height={height} />;
  return (
    <div>
      <div style={{ height }} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
            <CartesianGrid stroke={GRIDLINE} vertical={false} />
            <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: BASELINE }} interval="preserveStartEnd" tickMargin={8} />
            <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} width={48} />
            <Tooltip cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }} content={<ChartTooltip valueLabel={valueLabel} />} />
            <Bar dataKey="count" fill={color} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTableForScreenReaders data={data} caption={caption || valueLabel} valueLabel={valueLabel} />
    </div>
  );
}

const truncate = (text, max = 22) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** Horizontal bars for ranking named categories (specializations, doctors). */
export function HorizontalBarChart({ data = [], valueLabel = 'Count', color = SERIES_BLUE, caption }) {
  if (isEmpty(data)) return <NoData height={220} />;
  const rows = data.map((item) => ({ ...item, fullLabel: item.label, label: truncate(item.label) }));
  const height = Math.max(160, rows.length * 40 + 24);
  return (
    <div>
      <div style={{ height }} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 36, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={GRIDLINE} horizontal={false} />
            <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} />
            <YAxis type="category" dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: BASELINE }} width={150} />
            <Tooltip cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }} content={<ChartTooltip valueLabel={valueLabel} />} />
            <Bar
              dataKey="count"
              fill={color}
              radius={[0, 4, 4, 0]}
              maxBarSize={18}
              isAnimationActive={false}
              label={{ position: 'right', fill: '#0f172a', fontSize: 13, fontWeight: 600 }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTableForScreenReaders data={data} caption={caption || valueLabel} valueLabel={valueLabel} />
    </div>
  );
}

/**
 * Share of appointments per status. `data` is [{ label: 'PENDING', count }].
 * The legend names every segment and shows its count and share, so the
 * colours never carry the meaning alone.
 */
export function StatusDonut({ data = [], height = 220 }) {
  const counts = new Map(data.map((item) => [item.label, item.count]));
  const segments = STATUS_CHART_ORDER.map((status) => ({
    status,
    label: APPOINTMENT_STATUS[status].label,
    count: counts.get(status) || 0,
    fill: STATUS_CHART_COLORS[status],
  }));
  const total = segments.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) return <NoData height={height} />;
  const visible = segments.filter((item) => item.count > 0);

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative shrink-0" style={{ width: height, height }} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip content={<ChartTooltip valueLabel="Appointments" />} />
            <Pie
              data={visible}
              dataKey="count"
              nameKey="label"
              innerRadius="62%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270}
              stroke="#ffffff"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {visible.map((item) => (
                <Cell key={item.status} fill={item.fill} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-3xl font-bold text-ink">{formatNumber(total)}</span>
          <span className="text-xs text-muted">appointments</span>
        </div>
      </div>

      <ul className="grid w-full flex-1 grid-cols-1 gap-x-6 gap-y-2.5 min-[420px]:grid-cols-2 sm:grid-cols-1">
        {segments.map((item) => (
          <li key={item.status} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2 text-slate-600">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: item.fill }} aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </span>
            <span className="shrink-0 font-semibold text-ink tabular-nums">
              {item.count}
              <span className="ml-1.5 font-normal text-muted">{Math.round((item.count / total) * 100)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
