import type { ReactNode } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  FilePlus2,
  CheckCircle2,
  Activity,
  ReceiptIndianRupee,
  AlertCircle,
  Hourglass,
  UserX,
  BadgeIndianRupee,
  ClipboardCheck,
  ChevronRight,
  PartyPopper,
  Wrench,
  FileClock,
  Wallet,
  TrendingUp,
  TrendingDown,
  Minus,
  Timer,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  formatCompactCount,
  formatCompactRupee,
  formatFullCount,
  formatFullRupee,
} from '../../lib/formatNumber';
import EmptyData from '../EmptyData';
import type {
  DashboardAgingBucket,
  DashboardBillingSummary,
  DashboardOverview,
  DashboardTopDealerDue,
} from '../../types/dashboard.types';

const COLORS = {
  created: '#1a73e8',
  completed: '#1d7f50',
  grid: '#eef0f3',
  axis: '#667488',
};

const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

/** Bar width as % of the largest row; never thinner than 3% so small counts stay visible. */
const barWidth = (value: number, max: number) =>
  value > 0 && max > 0 ? `${Math.max(3, (value / max) * 100)}%` : '0%';

const plural = (n: number, word: string) => `${formatFullCount(n)} ${word}${n === 1 ? '' : 's'}`;

function formatShortDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function Rupee({ value, className }: { value: number; className?: string }) {
  return (
    <span className={className} title={formatFullRupee(value)}>
      {formatCompactRupee(value)}
    </span>
  );
}

interface Props {
  isAdmin: boolean;
  overview: DashboardOverview | null;
  loading: boolean;
  rangeLabel: string;
  /** Admin picked one user — invoice money is still business-wide. */
  userFilterActive: boolean;
  overdueCount: number;
  billingSummary: DashboardBillingSummary | null;
  topDealers: DashboardTopDealerDue[];
  aging: DashboardAgingBucket[];
  billingLoadFailed: boolean;
  /** Extra full-width section rendered at the end (staff: today's entries table). */
  footer?: ReactNode;
  onOpenFiles: (tab: string) => void;
  onOpenFile: (id: string) => void;
  onOpenBilling: (mode: 'new' | 'track') => void;
}

function Card({
  title,
  sub,
  badge,
  wide,
  className = '',
  children,
}: {
  title: string;
  sub?: string;
  badge?: ReactNode;
  wide?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`crm-chart-card${wide ? ' crm-dash-wide' : ''} ${className}`.trim()}>
      <div className="crm-chart-card-head">
        <div>
          <h2 className="crm-chart-title">{title}</h2>
          {sub ? <p className="crm-chart-sub">{sub}</p> : null}
        </div>
        {badge}
      </div>
      <div className="crm-chart-body crm-chart-body--auto">{children}</div>
    </section>
  );
}

function Empty({ title, description }: { title: string; description?: string }) {
  return (
    <EmptyData
      title={title}
      description={description}
      compact
      showIllustration={false}
      className="crm-empty-data--chart"
    />
  );
}

/* ---------------------------------------------------------------- Today */

function TodayStrip({
  overview,
  isAdmin,
  userFilterActive,
}: {
  overview: DashboardOverview;
  isAdmin: boolean;
  userFilterActive: boolean;
}) {
  const t = overview.today;
  const tiles: Array<{ label: string; value: string; title: string; icon: LucideIcon; tone: string }> = [
    {
      label: 'New files today',
      value: formatCompactCount(t.newFiles),
      title: formatFullCount(t.newFiles),
      icon: FilePlus2,
      tone: 'blue',
    },
    {
      label: 'Completed today',
      value: formatCompactCount(t.completed),
      title: formatFullCount(t.completed),
      icon: CheckCircle2,
      tone: 'green',
    },
    {
      label: 'Status updates today',
      value: formatCompactCount(t.statusUpdates),
      title: formatFullCount(t.statusUpdates),
      icon: Activity,
      tone: 'orange',
    },
  ];
  if (isAdmin && t.invoices) {
    tiles.push({
      label: `Invoices today · ${formatFullCount(t.invoices.count)}${userFilterActive ? ' (all users)' : ''}`,
      value: formatCompactRupee(t.invoices.amount),
      title: formatFullRupee(t.invoices.amount),
      icon: ReceiptIndianRupee,
      tone: 'gold',
    });
  }
  return (
    <div className="crm-dash-today" aria-label="Today at a glance">
      {tiles.map((tile) => (
        <div key={tile.label} className={`crm-dash-today-tile crm-dash-tone--${tile.tone}`}>
          <span className="crm-dash-today-icon">
            <tile.icon size={18} />
          </span>
          <div className="crm-dash-today-text">
            <strong className="crm-dash-today-value" title={tile.title}>
              {tile.value}
            </strong>
            <span className="crm-dash-today-label">{tile.label}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------- Money journey */

function MoneyJourneyCard({
  overview,
  billingSummary,
  billingLoadFailed,
  userFilterActive,
  onOpenBilling,
}: {
  overview: DashboardOverview;
  billingSummary: DashboardBillingSummary | null;
  billingLoadFailed: boolean;
  userFilterActive: boolean;
  onOpenBilling: (mode: 'new' | 'track') => void;
}) {
  const mj = overview.moneyJourney;
  if (!mj) return null;
  const s = billingSummary;
  const unpaidInvoices = s ? s.openCount + s.partialCount : 0;
  const collectedPct = s ? pct(s.received, s.invoiced) : 0;
  const unbilledAmount = mj.inProgress.amount + mj.readyToInvoice.amount;
  const badgeAmount = userFilterActive
    ? unbilledAmount
    : unbilledAmount + (s ? s.outstanding + s.received : 0);
  const badgeText = userFilterActive
    ? `Unbilled (user) ${formatCompactRupee(badgeAmount)}`
    : `Unbilled + invoiced ${formatCompactRupee(badgeAmount)}`;

  const stages: Array<{
    key: string;
    step: number;
    title: string;
    amount: number | null;
    sub: string;
    hint: string;
    tone: string;
    icon: LucideIcon;
    action?: { label: string; onClick: () => void };
  }> = [
    {
      key: 'progress',
      step: 1,
      title: 'Work in progress',
      amount: mj.inProgress.amount,
      sub: `${plural(mj.inProgress.files, 'open file')} with a bill`,
      hint: 'Can be invoiced once the work is completed',
      tone: 'blue',
      icon: Wrench,
    },
    {
      key: 'ready',
      step: 2,
      title: 'Ready to invoice',
      amount: mj.readyToInvoice.amount,
      sub: `${plural(mj.readyToInvoice.files, 'completed file')} not invoiced`,
      hint: 'Make invoices to start collecting',
      tone: 'orange',
      icon: FileClock,
      action: mj.readyToInvoice.files > 0 ? { label: 'Create invoice', onClick: () => onOpenBilling('new') } : undefined,
    },
    {
      key: 'due',
      step: 3,
      title: 'Awaiting payment',
      amount: s ? s.outstanding : null,
      sub: s ? `${plural(unpaidInvoices, 'unpaid invoice')}` : 'Not available',
      hint: 'Invoiced — follow up with dealers',
      tone: 'red',
      icon: Hourglass,
      action: unpaidInvoices > 0 ? { label: 'View invoices', onClick: () => onOpenBilling('track') } : undefined,
    },
    {
      key: 'received',
      step: 4,
      title: 'Received',
      amount: s ? s.received : null,
      sub: s ? `${plural(s.paidCount, 'invoice')} fully paid` : 'Not available',
      hint: 'Money already collected',
      tone: 'green',
      icon: Wallet,
    },
  ];

  return (
    <Card
      wide
      className="crm-dash-journey-card"
      title="Money journey"
      sub="Where every rupee of billed work is right now — from open file to money received"
      badge={
        <span className="crm-chart-badge crm-chart-badge--green" title={formatFullRupee(badgeAmount)}>
          {badgeText}
        </span>
      }
    >
      <ol className="crm-dash-journey">
        {stages.map((stage) => (
          <li key={stage.key} className={`crm-dash-journey-step crm-dash-tone--${stage.tone}`}>
            <div className="crm-dash-journey-top">
              <span className="crm-dash-journey-icon">
                <stage.icon size={16} />
              </span>
              <span className="crm-dash-journey-title">
                <span className="crm-dash-journey-num">Step {stage.step}</span>
                {stage.title}
              </span>
            </div>
            <strong className="crm-dash-journey-amount">
              {stage.amount == null ? '—' : <Rupee value={stage.amount} />}
            </strong>
            <span className="crm-dash-journey-sub">{stage.sub}</span>
            <span className="crm-dash-journey-hint">{stage.hint}</span>
            {stage.action ? (
              <button type="button" className="crm-dash-journey-action" onClick={stage.action.onClick}>
                {stage.action.label}
                <ChevronRight size={14} />
              </button>
            ) : null}
          </li>
        ))}
      </ol>

      {s && s.invoiced > 0 ? (
        <div className="crm-dash-collect">
          <div className="crm-dash-collect-head">
            <span>Collection rate</span>
            <strong>{collectedPct}%</strong>
          </div>
          <div className="crm-dash-money-bar" role="img" aria-label={`${collectedPct}% of invoiced amount received`}>
            <span className="crm-dash-money-bar-fill" style={{ width: `${collectedPct}%` }} />
          </div>
          <p className="crm-dash-money-note">
            <Rupee value={s.received} /> received out of <Rupee value={s.invoiced} /> invoiced
            {' · '}
            {plural(s.openCount, 'invoice')} with no payment yet, {formatFullCount(s.partialCount)} part-paid
          </p>
        </div>
      ) : null}

      {billingLoadFailed ? (
        <p className="crm-dash-footnote crm-dash-footnote--warn">
          Could not load invoice totals. Steps 3 and 4 will show after a refresh.
        </p>
      ) : null}
      {userFilterActive ? (
        <p className="crm-dash-footnote">
          Steps 1–2 follow the selected user. Steps 3–4 (invoices) always cover the whole business.
        </p>
      ) : null}
    </Card>
  );
}

/* ------------------------------------------------------ Receivables */

const AGING_TONES = ['crm-dash-age--1', 'crm-dash-age--2', 'crm-dash-age--3', 'crm-dash-age--5'];

function ReceivablesAgingCard({ aging, outstanding }: { aging: DashboardAgingBucket[]; outstanding: number }) {
  const hasDue = outstanding > 0 && aging.length > 0;
  const late = aging.filter((b) => b.key === 'd31_60' || b.key === 'd60_plus');
  const lateAmount = late.reduce((s, b) => s + b.amount, 0);
  return (
    <Card
      title="Payments due — by age"
      sub="How long dealers have been holding unpaid invoices"
      badge={
        lateAmount > 0 ? (
          <span className="crm-chart-badge crm-chart-badge--red" title={formatFullRupee(lateAmount)}>
            {formatCompactRupee(lateAmount)} late (30+ days)
          </span>
        ) : null
      }
    >
      {hasDue ? (
        <>
          <div className="crm-dash-stackbar" role="img" aria-label="Outstanding amount by invoice age">
            {aging.map((b, i) =>
              b.amount > 0 ? (
                <span
                  key={b.key}
                  className={`crm-dash-stackbar-seg ${AGING_TONES[i] || ''}`}
                  style={{ flexGrow: b.amount }}
                  title={`${b.label}: ${formatFullRupee(b.amount)}`}
                />
              ) : null
            )}
          </div>
          <ul className="crm-dash-agelist">
            {aging.map((b, i) => (
              <li key={b.key} className={b.amount === 0 ? 'is-zero' : ''}>
                <span className={`crm-dash-dot ${AGING_TONES[i] || ''}`} />
                <span className="crm-dash-agelist-label">{b.label}</span>
                <span className="crm-dash-agelist-sub">{plural(b.invoices, 'invoice')}</span>
                <Rupee value={b.amount} className="crm-dash-agelist-amount" />
                <span className="crm-dash-agelist-pct">{pct(b.amount, outstanding)}%</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <Empty title="Nothing is due" description="Every invoice is fully paid." />
      )}
    </Card>
  );
}

function DealersDueCard({
  topDealers,
  onOpenBilling,
}: {
  topDealers: DashboardTopDealerDue[];
  onOpenBilling: (mode: 'new' | 'track') => void;
}) {
  return (
    <Card title="Collect from these dealers" sub="Highest unpaid balance first — top 5">
      {topDealers.length ? (
        <>
          <ol className="crm-dash-dealer-list">
            {topDealers.map((dealer, index) => (
              <li key={dealer.dealerId} className="crm-dash-dealer-row">
                <span className="crm-dash-dealer-rank">{index + 1}</span>
                <div className="crm-dash-dealer-main">
                  <p className="crm-dash-dealer-name" title={dealer.name}>
                    {dealer.name}
                  </p>
                  <p className="crm-dash-dealer-sub">
                    {plural(dealer.unpaidInvoices, 'unpaid invoice')}
                    {dealer.oldestUnpaidAt ? ` · since ${formatShortDate(dealer.oldestUnpaidAt)}` : ''}
                  </p>
                </div>
                <Rupee value={dealer.outstanding} className="crm-dash-dealer-amount" />
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="crm-btn crm-btn--secondary crm-dash-card-link"
            onClick={() => onOpenBilling('track')}
          >
            Open invoice history
          </button>
        </>
      ) : (
        <Empty title="No dealer owes money" description="Dealers with unpaid invoices show up here." />
      )}
    </Card>
  );
}

/* --------------------------------------------------------- Pipeline */

const AGE_TONES = ['crm-dash-age--1', 'crm-dash-age--2', 'crm-dash-age--3', 'crm-dash-age--4', 'crm-dash-age--5'];

function PipelineCard({
  overview,
  rangeLabel,
  onOpenFiles,
}: {
  overview: DashboardOverview;
  rangeLabel: string;
  onOpenFiles: (tab: string) => void;
}) {
  const p = overview.pipeline;
  const { created, completed } = overview.flowTotals;
  const net = created - completed;
  const t = overview.turnaround;
  const oldCount = overview.openAging
    .filter((b) => b.key === 'd31_60' || b.key === 'd60_plus')
    .reduce((s, b) => s + b.count, 0);

  const stages = [
    { key: 'pending', label: 'Pending', value: p.pending, tab: 'pending', tone: 'red' },
    { key: 'progress', label: 'In Process', value: p.inProgress, tab: 'in_progress', tone: 'orange' },
    { key: 'objection', label: 'Objection', value: p.objection, tab: 'objection', tone: 'purple' },
    { key: 'hold', label: 'On Hold', value: p.onHold, tab: 'hold', tone: 'blue' },
  ];

  const TrendIcon = net > 0 ? TrendingUp : net < 0 ? TrendingDown : Minus;
  const trendTone = net > 0 ? 'red' : net < 0 ? 'green' : 'blue';
  const trendText =
    net > 0
      ? `Backlog grew by ${formatFullCount(net)} — more files came in than were completed.`
      : net < 0
        ? `Backlog reduced by ${formatFullCount(-net)} — the team completed more than came in.`
        : 'Work kept pace — as many files completed as came in.';

  return (
    <Card
      title="File pipeline"
      sub="Where open files are stuck, and whether the work is keeping up"
      badge={<span className="crm-chart-badge">{formatFullCount(p.open)} open</span>}
    >
      <div className="crm-dash-pipe">
        {stages.map((stage) => (
          <button
            key={stage.key}
            type="button"
            className={`crm-dash-pipe-stage crm-dash-tone--${stage.tone}`}
            onClick={() => onOpenFiles(stage.tab)}
            title={`Open ${stage.label} files`}
          >
            <strong>{formatFullCount(stage.value)}</strong>
            <span>{stage.label}</span>
          </button>
        ))}
        <ChevronRight size={18} className="crm-dash-pipe-arrow" aria-hidden />
        <button
          type="button"
          className="crm-dash-pipe-stage crm-dash-pipe-stage--done crm-dash-tone--green"
          onClick={() => onOpenFiles('completed')}
          title="Open Completed files"
        >
          <strong>{formatFullCount(completed)}</strong>
          <span>Completed</span>
          <small>{rangeLabel}</small>
        </button>
      </div>

      <div className={`crm-dash-trend crm-dash-tone--${trendTone}`}>
        <span className="crm-dash-trend-icon">
          <TrendIcon size={16} />
        </span>
        <p>
          <strong>{rangeLabel}:</strong> {formatFullCount(created)} new files came in,{' '}
          {formatFullCount(completed)} were completed. {trendText}
        </p>
      </div>

      <p className="crm-dash-section-label">How old are the open files?</p>
      {p.open > 0 ? (
        <>
          <div className="crm-dash-stackbar" role="img" aria-label="Open files by age">
            {overview.openAging.map((b, i) =>
              b.count > 0 ? (
                <span
                  key={b.key}
                  className={`crm-dash-stackbar-seg ${AGE_TONES[i]}`}
                  style={{ flexGrow: b.count }}
                  title={`${b.label}: ${formatFullCount(b.count)} files`}
                />
              ) : null
            )}
          </div>
          <ul className="crm-dash-legend crm-dash-legend--counts">
            {overview.openAging.map((b, i) => (
              <li key={b.key}>
                <span className={`crm-dash-dot ${AGE_TONES[i]}`} />
                {b.label} <strong>{formatFullCount(b.count)}</strong>
              </li>
            ))}
          </ul>
          {oldCount > 0 ? (
            <p className="crm-dash-footnote crm-dash-footnote--warn">
              {plural(oldCount, 'open file')} ({pct(oldCount, p.open)}%) are older than 30 days.
            </p>
          ) : null}
        </>
      ) : (
        <p className="crm-dash-footnote">No open files right now.</p>
      )}

      {t.avgDays != null ? (
        <div className="crm-dash-turnaround">
          <Timer size={16} />
          <span>
            Files take <strong>{t.avgDays} days</strong> on average to complete
            {t.within15Pct != null ? (
              <>
                {' · '}
                <strong>{t.within15Pct}%</strong> done within 15 days
              </>
            ) : null}
            <span className="crm-dash-turnaround-sub"> ({plural(t.completed, 'file')} completed, {rangeLabel})</span>
          </span>
        </div>
      ) : null}
    </Card>
  );
}

/* -------------------------------------------------------- Attention */

function AttentionCard({
  overview,
  isAdmin,
  overdueCount,
  onOpenFiles,
  onOpenFile,
  onOpenBilling,
}: {
  overview: DashboardOverview;
  isAdmin: boolean;
  overdueCount: number;
  onOpenFiles: (tab: string) => void;
  onOpenFile: (id: string) => void;
  onOpenBilling: (mode: 'new' | 'track') => void;
}) {
  const a = overview.attention;
  const items: Array<{
    key: string;
    label: string;
    sub: string;
    value: string;
    icon: LucideIcon;
    tone: string;
    count: number;
    onClick?: () => void;
  }> = [
    {
      key: 'objection',
      label: 'Objections waiting 3+ days',
      sub: 'No follow-up yet · open Objection list',
      value: formatFullCount(overdueCount),
      count: overdueCount,
      icon: AlertCircle,
      tone: 'red',
      onClick: () => onOpenFiles('objection'),
    },
    {
      key: 'stuck',
      label: `No update for ${a.stuckDays}+ days`,
      sub: 'Pending / In Process with no status change',
      value: formatFullCount(a.stuckCount),
      count: a.stuckCount,
      icon: Hourglass,
      tone: 'orange',
    },
    {
      key: 'unassigned',
      label: 'Open files without field agent',
      sub: 'Nobody assigned to visit the RTO',
      value: formatFullCount(a.unassignedOpen),
      count: a.unassignedOpen,
      icon: UserX,
      tone: 'blue',
    },
  ];
  if (isAdmin && a.zeroBillCompleted != null) {
    items.push({
      key: 'zero-bill',
      label: 'Completed with ₹0 bill',
      sub: 'Add the bill amount, otherwise it is never invoiced',
      value: formatFullCount(a.zeroBillCompleted),
      count: a.zeroBillCompleted,
      icon: BadgeIndianRupee,
      tone: 'purple',
      onClick: () => onOpenFiles('completed'),
    });
  }
  if (isAdmin && a.readyToInvoice) {
    items.push({
      key: 'ready',
      label: 'Completed, not invoiced',
      sub: `${plural(a.readyToInvoice.files, 'file')} · open Billing`,
      value: formatCompactRupee(a.readyToInvoice.amount),
      count: a.readyToInvoice.files,
      icon: ClipboardCheck,
      tone: 'green',
      onClick: () => onOpenBilling('new'),
    });
  }

  const allClear = items.every((item) => item.count === 0);

  return (
    <Card title="Needs attention" sub="Things to act on now">
      {allClear ? (
        <div className="crm-dash-all-clear">
          <PartyPopper size={22} />
          <p>All clear — nothing is waiting on you.</p>
        </div>
      ) : (
        <ul className="crm-dash-attn-list">
          {items.map((item) => {
            const content = (
              <>
                <span className="crm-dash-attn-icon">
                  <item.icon size={16} />
                </span>
                <span className="crm-dash-attn-main">
                  <span className="crm-dash-attn-label">{item.label}</span>
                  <span className="crm-dash-attn-sub">{item.sub}</span>
                </span>
                <strong className="crm-dash-attn-value">{item.value}</strong>
                {item.onClick ? <ChevronRight size={16} className="crm-dash-attn-chev" /> : null}
              </>
            );
            return (
              <li
                key={item.key}
                className={`crm-dash-attn-item crm-dash-tone--${item.tone}${item.count === 0 ? ' is-zero' : ''}`}
              >
                {item.onClick ? (
                  <button type="button" className="crm-dash-attn-row" onClick={item.onClick}>
                    {content}
                  </button>
                ) : (
                  <div className="crm-dash-attn-row">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {a.stuckFiles.length ? (
        <div className="crm-dash-stuck">
          <p className="crm-dash-section-label">Longest without an update</p>
          <ul className="crm-dash-stuck-list">
            {a.stuckFiles.map((f) => (
              <li key={f.id}>
                <button type="button" className="crm-dash-stuck-row" onClick={() => onOpenFile(f.id)}>
                  <span className="crm-dash-stuck-main">
                    <span className="crm-dash-stuck-title">
                      {f.fileNumber || 'File'}
                      {f.vehicleNo ? ` · ${f.vehicleNo}` : ''}
                    </span>
                    <span className="crm-dash-stuck-sub">
                      {[f.dealerName, f.rtoName, f.workType].filter(Boolean).join(' · ') || '—'}
                    </span>
                  </span>
                  <span className="crm-dash-stuck-meta">
                    <span className={`crm-dash-status crm-dash-status--${f.status}`}>{f.statusLabel}</span>
                    {f.days != null ? <strong>{f.days}d</strong> : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}

/* ---------------------------------------------------------- Monthly */

interface MonthlyTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: DashboardOverview['monthly'][number] }>;
}

function MonthlyTooltip({ active, payload }: MonthlyTooltipProps) {
  const row = active ? payload?.[0]?.payload : undefined;
  if (!row) return null;
  return (
    <div className="crm-chart-tooltip">
      <p className="crm-chart-tooltip-title">{row.label}</p>
      <p className="crm-dash-tip-line">
        <span className="crm-dash-dot" style={{ background: COLORS.created }} />
        {formatFullCount(row.created)} new files
      </p>
      <p className="crm-dash-tip-line">
        <span className="crm-dash-dot" style={{ background: COLORS.completed }} />
        {formatFullCount(row.completed)} completed
      </p>
    </div>
  );
}

function MonthlyCard({
  overview,
  isAdmin,
  userFilterActive,
}: {
  overview: DashboardOverview;
  isAdmin: boolean;
  userFilterActive: boolean;
}) {
  const rows = overview.monthly;
  const showInvoices = isAdmin && !userFilterActive;
  const hasData = rows.some(
    (r) => r.created > 0 || r.completed > 0 || (showInvoices && (r.invoiced ?? 0) > 0)
  );
  const best = rows.reduce((top, r) => (r.completed > top.completed ? r : top), rows[0]);
  return (
    <Card
      wide
      title="Month by month"
      sub={
        showInvoices
          ? 'Files in vs completed, and the money billed, invoiced and received — last 6 months'
          : isAdmin
            ? 'Files in vs completed and amount billed for the selected user — last 6 months'
            : 'Files in vs completed — last 6 months'
      }
      badge={
        hasData && best && best.completed > 0 ? (
          <span className="crm-chart-badge crm-chart-badge--green">
            Best month: {best.label} ({formatFullCount(best.completed)} completed)
          </span>
        ) : null
      }
    >
      {hasData ? (
        <div className="crm-dash-monthly">
          <div className="crm-dash-monthly-chart">
            <div className="crm-dash-flow-totals">
              <span>
                <span className="crm-dash-dot" style={{ background: COLORS.created }} />
                New files
              </span>
              <span>
                <span className="crm-dash-dot" style={{ background: COLORS.completed }} />
                Completed
              </span>
            </div>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={rows} margin={{ top: 8, right: 4, left: -20, bottom: 0 }} barGap={3}>
                <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: COLORS.axis }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: COLORS.axis }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'rgba(26, 115, 232, 0.06)' }} content={<MonthlyTooltip />} />
                <Bar dataKey="created" fill={COLORS.created} radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="completed" fill={COLORS.completed} radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="crm-dash-table-wrap">
            <table className="crm-dash-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>New files</th>
                  <th>Completed</th>
                  <th>Backlog</th>
                  {isAdmin ? <th>Billed</th> : null}
                  {showInvoices ? (
                    <>
                      <th>Invoiced</th>
                      <th>Received</th>
                    </>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {[...rows].reverse().map((r) => {
                  const net = r.created - r.completed;
                  return (
                    <tr key={r.key}>
                      <td>{r.label}</td>
                      <td>{formatFullCount(r.created)}</td>
                      <td>{formatFullCount(r.completed)}</td>
                      <td className={net > 0 ? 'is-up' : net < 0 ? 'is-down' : ''}>
                        {net > 0 ? `+${formatFullCount(net)}` : net < 0 ? `−${formatFullCount(-net)}` : '0'}
                      </td>
                      {isAdmin ? (
                        <td>
                          <Rupee value={r.billed ?? 0} />
                        </td>
                      ) : null}
                      {showInvoices ? (
                        <>
                          <td>
                            <Rupee value={r.invoiced ?? 0} />
                          </td>
                          <td className="is-money">
                            <Rupee value={r.received ?? 0} />
                          </td>
                        </>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="crm-dash-footnote">
              Backlog: + means more files came in than were completed that month.
              {showInvoices
                ? ' Billed = bill amount on files entered that month. Received = paid so far on invoices made that month.'
                : isAdmin
                  ? ' Billed = bill amount on files entered by this user. Switch to All users to view business-wide Invoiced and Received.'
                  : ''}
            </p>
          </div>
        </div>
      ) : (
        <Empty title="No files in the last 6 months" />
      )}
    </Card>
  );
}

/* ---------------------------------------------------------- Workload */

const RTO_SEGMENTS = [
  { key: 'pending', label: 'Pending', className: 'crm-dash-seg--pending' },
  { key: 'inProgress', label: 'In Process', className: 'crm-dash-seg--progress' },
  { key: 'objection', label: 'Objection', className: 'crm-dash-seg--objection' },
  { key: 'onHold', label: 'Hold', className: 'crm-dash-seg--hold' },
] as const;

function RtoLoadCard({ overview }: { overview: DashboardOverview }) {
  const rows = overview.rtoLoad;
  const max = Math.max(...rows.map((r) => r.open), 0);
  return (
    <Card title="RTO workload" sub="Open files at each RTO right now">
      {rows.length ? (
        <>
          <ul className="crm-dash-legend">
            {RTO_SEGMENTS.map((seg) => (
              <li key={seg.key}>
                <span className={`crm-dash-dot ${seg.className}`} />
                {seg.label}
              </li>
            ))}
          </ul>
          <ul className="crm-dash-bars">
            {rows.map((row) => (
              <li key={row.name} className="crm-dash-bar-row">
                <div className="crm-dash-bar-head">
                  <span className="crm-dash-bar-name" title={row.name}>
                    {row.name}
                  </span>
                  <strong>{formatFullCount(row.open)}</strong>
                </div>
                <div
                  className="crm-dash-bar-track"
                  title={RTO_SEGMENTS.map((seg) => `${seg.label} ${row[seg.key]}`).join(' · ')}
                >
                  <div className="crm-dash-bar-stack" style={{ width: barWidth(row.open, max) }}>
                    {RTO_SEGMENTS.map((seg) =>
                      row[seg.key] > 0 ? (
                        <span
                          key={seg.key}
                          className={`crm-dash-seg ${seg.className}`}
                          style={{ flexGrow: row[seg.key] }}
                        />
                      ) : null
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <Empty title="No open files" description="Every file is completed or returned." />
      )}
    </Card>
  );
}

function AgentLoadCard({ overview }: { overview: DashboardOverview }) {
  const rows = overview.agentLoad;
  const max = Math.max(...rows.map((r) => r.open), 0);
  return (
    <Card title="Field agent workload" sub="Open files assigned to each agent">
      {rows.length ? (
        <ul className="crm-dash-bars">
          {rows.map((row) => (
            <li key={row.id} className="crm-dash-bar-row">
              <div className="crm-dash-bar-head">
                <span className="crm-dash-bar-name" title={row.name}>
                  {row.name}
                  {row.rto ? <span className="crm-dash-bar-sub"> · {row.rto}</span> : null}
                </span>
                <span className="crm-dash-bar-figures">
                  {row.objection > 0 ? (
                    <span className="crm-dash-status crm-dash-status--objection">
                      {formatFullCount(row.objection)} objection
                    </span>
                  ) : null}
                  <strong>{formatFullCount(row.open)}</strong>
                </span>
              </div>
              <div className="crm-dash-bar-track">
                <span
                  className="crm-dash-bar-fill crm-dash-bar-fill--agent"
                  style={{ width: barWidth(row.open, max) }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No open files assigned" description="Assign field agents from the file form." />
      )}
    </Card>
  );
}

function WorkTypesCard({
  overview,
  isAdmin,
  rangeLabel,
  wide,
}: {
  overview: DashboardOverview;
  isAdmin: boolean;
  rangeLabel: string;
  wide?: boolean;
}) {
  const rows = overview.workTypes;
  const max = Math.max(...rows.map((r) => r.count), 0);
  const total = overview.flowTotals.created;
  return (
    <Card wide={wide} title="Work types" sub={`Most common work and how long it takes — ${rangeLabel}`}>
      {rows.length ? (
        <ul className="crm-dash-bars">
          {rows.map((row) => (
            <li key={row.name} className="crm-dash-bar-row">
              <div className="crm-dash-bar-head">
                <span className="crm-dash-bar-name" title={row.name}>
                  {row.name}
                  <span className="crm-dash-bar-sub"> · {pct(row.count, total)}%</span>
                </span>
                <span className="crm-dash-bar-figures">
                  {row.avgDays != null ? (
                    <span className="crm-dash-chip" title="Average days from entry to completion">
                      <Timer size={12} /> {Math.round(row.avgDays)}d
                    </span>
                  ) : null}
                  {isAdmin && row.amount != null ? <Rupee value={row.amount} className="crm-dash-bar-money" /> : null}
                  <strong>{formatFullCount(row.count)}</strong>
                </span>
              </div>
              <div className="crm-dash-bar-track">
                <span className="crm-dash-bar-fill" style={{ width: barWidth(row.count, max) }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No files in this period" />
      )}
    </Card>
  );
}

function DealerBusinessCard({ overview, rangeLabel }: { overview: DashboardOverview; rangeLabel: string }) {
  const rows = overview.topDealersByBusiness ?? [];
  return (
    <Card title="Top dealers by business" sub={`Bill amount on new files — ${rangeLabel}`}>
      {rows.length ? (
        <ol className="crm-dash-dealer-list">
          {rows.map((dealer, index) => (
            <li key={`${dealer.name}-${index}`} className="crm-dash-dealer-row">
              <span className="crm-dash-dealer-rank">{index + 1}</span>
              <div className="crm-dash-dealer-main">
                <p className="crm-dash-dealer-name" title={dealer.name}>
                  {dealer.name}
                </p>
                <p className="crm-dash-dealer-sub">{plural(dealer.files, 'file')}</p>
              </div>
              <Rupee value={dealer.amount} className="crm-dash-dealer-amount crm-dash-dealer-amount--positive" />
            </li>
          ))}
        </ol>
      ) : (
        <Empty title="No dealer business in this period" />
      )}
    </Card>
  );
}

function TeamCard({ overview, rangeLabel }: { overview: DashboardOverview; rangeLabel: string }) {
  const rows = overview.team ?? [];
  return (
    <Card wide title="Team activity" sub={`Files entered by each user — ${rangeLabel}`}>
      {rows.length ? (
        <div className="crm-dash-table-wrap">
          <table className="crm-dash-table">
            <thead>
              <tr>
                <th>User</th>
                <th>New files</th>
                <th>Their files completed</th>
                <th>Open now</th>
                <th>Billed</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="is-name">{r.name}</td>
                  <td>{formatFullCount(r.created)}</td>
                  <td>{formatFullCount(r.completed)}</td>
                  <td>{formatFullCount(r.open)}</td>
                  <td className="is-money">
                    <Rupee value={r.billed} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="No activity in this period" />
      )}
    </Card>
  );
}

/* ------------------------------------------------------------ Page */

export default function DashboardOverviewSections({
  isAdmin,
  overview,
  loading,
  rangeLabel,
  userFilterActive,
  overdueCount,
  billingSummary,
  topDealers,
  aging,
  billingLoadFailed,
  footer,
  onOpenFiles,
  onOpenFile,
  onOpenBilling,
}: Props) {
  if (!overview) {
    return (
      <div className="crm-dash-grid">
        <Card wide title="Platform overview">
          <Empty
            title={loading ? 'Loading overview…' : 'Overview is not available right now'}
            description={loading ? undefined : 'Refresh the page to try again.'}
          />
        </Card>
        {footer}
      </div>
    );
  }

  return (
    <>
      <TodayStrip overview={overview} isAdmin={isAdmin} userFilterActive={userFilterActive} />

      <div className="crm-dash-grid crm-animate-stagger-slow">
        {isAdmin ? (
          <>
            <MoneyJourneyCard
              overview={overview}
              billingSummary={billingSummary}
              billingLoadFailed={billingLoadFailed}
              userFilterActive={userFilterActive}
              onOpenBilling={onOpenBilling}
            />
            <ReceivablesAgingCard aging={aging} outstanding={billingSummary?.outstanding ?? 0} />
            <DealersDueCard topDealers={topDealers} onOpenBilling={onOpenBilling} />
          </>
        ) : null}

        <PipelineCard overview={overview} rangeLabel={rangeLabel} onOpenFiles={onOpenFiles} />
        <AttentionCard
          overview={overview}
          isAdmin={isAdmin}
          overdueCount={overdueCount}
          onOpenFiles={onOpenFiles}
          onOpenFile={onOpenFile}
          onOpenBilling={onOpenBilling}
        />

        <MonthlyCard overview={overview} isAdmin={isAdmin} userFilterActive={userFilterActive} />

        <RtoLoadCard overview={overview} />
        <AgentLoadCard overview={overview} />

        <WorkTypesCard overview={overview} isAdmin={isAdmin} rangeLabel={rangeLabel} wide={!isAdmin} />
        {isAdmin ? <DealerBusinessCard overview={overview} rangeLabel={rangeLabel} /> : null}

        {isAdmin ? <TeamCard overview={overview} rangeLabel={rangeLabel} /> : null}

        {footer}
      </div>
    </>
  );
}
