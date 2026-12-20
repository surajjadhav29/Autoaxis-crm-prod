import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Clock,
  Loader2,
  AlertCircle,
  CheckCircle2,
  PauseCircle,
  RotateCcw,
  IndianRupee,
} from 'lucide-react';
import { useAuth } from '@/features/auth';
import {
  fetchDashboardBillingSummary,
  fetchDashboardLists,
  fetchDashboardOverview,
  fetchStats,
} from '../services/fileService';
import { fetchAllUsers } from '../services/userService';
import {
  formatCompactCount,
  formatCompactRupee,
  formatFullCount,
  formatFullRupee,
} from '../lib/formatNumber';
import { getApiError } from '../lib/apiError';
import ObjectionReminderBanner from '../components/ObjectionReminderBanner';
import { useOverdueObjections } from '@/context/OverdueObjectionContext';
import StatCard from '../components/StatCard';
import StaffTodayFilesTable from '../components/StaffTodayFilesTable';
import DashboardOverviewSections from '../components/dashboard/DashboardOverviewSections';
import type { FileRecord, FileStats } from '@/types/file.types';
import type { User } from '@/types/user.types';
import type {
  DashboardAgingBucket,
  DashboardBillingSummary,
  DashboardOverview,
  DashboardTopDealerDue,
} from '@/types/dashboard.types';

function localDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function defaultChartDateRange() {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - 30);
  return { dateFrom: localDateInputValue(start), dateTo: localDateInputValue(end) };
}

function formatChartRangeLabel(dateFrom: string, dateTo: string): string {
  const fmt = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  if (dateFrom && dateTo) return `${fmt(dateFrom)} – ${fmt(dateTo)}`;
  if (dateFrom) return `From ${fmt(dateFrom)}`;
  if (dateTo) return `Until ${fmt(dateTo)}`;
  return 'Custom range';
}

const pct = (part: number | undefined, total: number) =>
  total > 0 ? Math.round(((part ?? 0) / total) * 100) : 0;

const FILE_TAB_LINKS = {
  total: 'all',
  pending: 'pending',
  inProgress: 'in_progress',
  hold: 'hold',
  objection: 'objection',
  completed: 'completed',
  returnPaper: 'return_paper',
};

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const { overdueCount } = useOverdueObjections();
  const navigate = useNavigate();
  const [chartDateFrom, setChartDateFrom] = useState(() => defaultChartDateRange().dateFrom);
  const [chartDateTo, setChartDateTo] = useState(() => defaultChartDateRange().dateTo);
  const chartRangeLabel = formatChartRangeLabel(chartDateFrom, chartDateTo);
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [billingSummary, setBillingSummary] = useState<DashboardBillingSummary | null>(null);
  const [topDealers, setTopDealers] = useState<DashboardTopDealerDue[]>([]);
  const [aging, setAging] = useState<DashboardAgingBucket[]>([]);
  const [billingLoadFailed, setBillingLoadFailed] = useState(false);
  const [staffTodayFiles, setStaffTodayFiles] = useState<FileRecord[]>([]);
  const [stats, setStats] = useState<FileStats | null>(null);
  const [filterUserId, setFilterUserId] = useState('');
  const [ownerUsers, setOwnerUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!isAdmin || !user) return;
    fetchAllUsers()
      .then(setOwnerUsers)
      .catch(() => setOwnerUsers([]));
  }, [isAdmin, user]);

  const listOpts = useMemo(
    () => (isAdmin && filterUserId ? { filterUserId } : {}),
    [isAdmin, filterUserId]
  );

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [statData, overviewData, listsData, billingData] = await Promise.all([
        fetchStats(user, listOpts),
        // Staff have no date controls; the server then uses the last 30 days.
        fetchDashboardOverview(
          user,
          isAdmin ? { ...listOpts, dateFrom: chartDateFrom, dateTo: chartDateTo } : {}
        ),
        fetchDashboardLists(user, listOpts),
        // Money cards are extra: if they fail, the rest of the dashboard still loads.
        isAdmin ? fetchDashboardBillingSummary().catch(() => null) : Promise.resolve(null),
      ]);
      setStats(statData);
      setOverview(overviewData);
      setStaffTodayFiles(listsData.staffTodayFiles || []);
      setBillingSummary(billingData?.summary ?? null);
      setTopDealers(billingData?.topDealers ?? []);
      setAging(billingData?.aging ?? []);
      setBillingLoadFailed(isAdmin && !billingData);
    } catch (err) {
      setError(getApiError(err, 'Failed to load dashboard data. Please try again.'));
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin, listOpts, chartDateFrom, chartDateTo]);

  useEffect(() => {
    load();
  }, [load]);

  // All KPI counts are served by the backend dashboard stats API.
  // Total Records leaves out Paper Return; that status has its own card.
  const s = stats || {};
  const allRecords = s.totalRecords ?? 0;
  const total = Math.max(0, allRecords - (s.returnPaper ?? 0));
  const totalPayment = s.totalBilling ?? 0;
  const activePipeline = s.live ?? (s.pending ?? 0) + (s.inProcess ?? 0);

  const goToFiles = (tab: string) => {
    const params = new URLSearchParams({ tab });
    if (isAdmin && filterUserId) params.set('userId', filterUserId);
    navigate(`/files?${params.toString()}`);
  };

  const staffStatCards = (
    <>
      <StatCard
        label="Total Records"
        value={formatCompactCount(total)}
        valueTitle={formatFullCount(total)}
        meta={`${activePipeline} active in pipeline · View records`}
        icon={FileText}
        tone="blue"
        onClick={() => goToFiles(FILE_TAB_LINKS.total)}
      />
      <StatCard
        label="Pending"
        value={formatCompactCount(s.pending ?? 0)}
        valueTitle={formatFullCount(s.pending ?? 0)}
        meta={`${pct(s.pending, total)}% of your records · View`}
        icon={Clock}
        tone="red"
        onClick={() => goToFiles(FILE_TAB_LINKS.pending)}
      />
      <StatCard
        label="In Process"
        value={formatCompactCount(s.inProcess ?? 0)}
        valueTitle={formatFullCount(s.inProcess ?? 0)}
        meta={`${pct(s.inProcess, total)}% of your records · View`}
        icon={Loader2}
        tone="orange"
        onClick={() => goToFiles(FILE_TAB_LINKS.inProgress)}
      />
      <StatCard
        label="Hold Sheet"
        value={formatCompactCount(s.holdSheet ?? 0)}
        valueTitle={formatFullCount(s.holdSheet ?? 0)}
        meta="Manually marked on hold · View records"
        icon={PauseCircle}
        tone="sky"
        onClick={() => goToFiles(FILE_TAB_LINKS.hold)}
      />
      <StatCard
        label="Completed"
        value={formatCompactCount(s.completed ?? 0)}
        valueTitle={formatFullCount(s.completed ?? 0)}
        meta={`${pct(s.completed, total)}% of your records · View`}
        icon={CheckCircle2}
        tone="green"
        onClick={() => goToFiles(FILE_TAB_LINKS.completed)}
      />
    </>
  );

  return (
    <div className={`crm-page crm-dashboard crm-page--dashboard ${isAdmin ? '' : 'crm-dashboard--staff'}`}>
      <div className="crm-page-head-row crm-dashboard-head">
        <div className="crm-page-head">
          <h1 className="crm-title">Dashboard</h1>
        </div>

        {isAdmin ? (
          <div className="crm-dashboard-controls print:hidden">
            <select
              className="crm-dashboard-control"
              value={filterUserId}
              onChange={(e) => setFilterUserId(e.target.value)}
              aria-label="Filter by user"
            >
              <option value="">All users</option>
              {ownerUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>

            <label className="crm-dashboard-date-label">
              <span>Start</span>
              <input
                type="date"
                className="crm-dashboard-control crm-dashboard-control--date"
                value={chartDateFrom}
                max={chartDateTo || undefined}
                onChange={(e) => setChartDateFrom(e.target.value)}
                aria-label="Start date"
              />
            </label>

            <label className="crm-dashboard-date-label">
              <span>End</span>
              <input
                type="date"
                className="crm-dashboard-control crm-dashboard-control--date"
                value={chartDateTo}
                min={chartDateFrom || undefined}
                max={localDateInputValue(new Date())}
                onChange={(e) => setChartDateTo(e.target.value)}
                aria-label="End date"
              />
            </label>
          </div>
        ) : null}
      </div>

      <ObjectionReminderBanner />

      <div className="crm-dashboard-body">

      {error && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#f8e4e4] bg-[#fef7f7] px-4 py-3 text-[13px] text-[#c40020]"
          role="alert"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="crm-btn crm-btn--secondary shrink-0 disabled:cursor-not-allowed disabled:opacity-55"
          >
            <RotateCcw size={14} />
            {loading ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      )}

      <div className="crm-dashboard-kpis crm-animate-stagger">
        {isAdmin ? (
          <>
            <StatCard
              label="Total Records"
              value={formatCompactCount(total)}
              valueTitle={formatFullCount(total)}
              meta={`${activePipeline} active in pipeline · View records`}
              icon={FileText}
              tone="blue"
              onClick={() => goToFiles(FILE_TAB_LINKS.total)}
            />
            <StatCard
              label="Pending"
              value={formatCompactCount(s.pending ?? 0)}
              valueTitle={formatFullCount(s.pending ?? 0)}
              meta={`${pct(s.pending, total)}% of total · View records`}
              icon={Clock}
              tone="red"
              onClick={() => goToFiles(FILE_TAB_LINKS.pending)}
            />
            <StatCard
              label="In Process"
              value={formatCompactCount(s.inProcess ?? 0)}
              valueTitle={formatFullCount(s.inProcess ?? 0)}
              meta={`${pct(s.inProcess, total)}% of total · View records`}
              icon={Loader2}
              tone="orange"
              onClick={() => goToFiles(FILE_TAB_LINKS.inProgress)}
            />
            <StatCard
              label="Hold Sheet"
              value={formatCompactCount(s.holdSheet ?? 0)}
              valueTitle={formatFullCount(s.holdSheet ?? 0)}
              meta="Manually marked on hold · View records"
              icon={PauseCircle}
              tone="sky"
              onClick={() => goToFiles(FILE_TAB_LINKS.hold)}
            />
            <StatCard
              label="Objection"
              value={formatCompactCount(s.objection ?? 0)}
              valueTitle={formatFullCount(s.objection ?? 0)}
              meta={
                overdueCount > 0
                  ? `${overdueCount} need action (3+ days) · View records`
                  : `${pct(s.objection, total)}% of total · View records`
              }
              icon={AlertCircle}
              tone="purple"
              onClick={() => goToFiles(FILE_TAB_LINKS.objection)}
            />
            <StatCard
              label="Completed"
              value={formatCompactCount(s.completed ?? 0)}
              valueTitle={formatFullCount(s.completed ?? 0)}
              meta={`${pct(s.completed, total)}% of total · View records`}
              icon={CheckCircle2}
              tone="green"
              onClick={() => goToFiles(FILE_TAB_LINKS.completed)}
            />
            <StatCard
              label="Return Paper"
              value={formatCompactCount(s.returnPaper ?? 0)}
              valueTitle={formatFullCount(s.returnPaper ?? 0)}
              meta={`${pct(s.returnPaper, allRecords)}% of total · View records`}
              icon={RotateCcw}
              tone="default"
              onClick={() => goToFiles(FILE_TAB_LINKS.returnPaper)}
            />
            <StatCard
              label="Total Billing"
              value={formatCompactRupee(totalPayment)}
              valueTitle={formatFullRupee(totalPayment)}
              meta={`Across ${formatFullCount(allRecords)} records`}
              icon={IndianRupee}
              tone="gold"
              readOnly
            />
          </>
        ) : (
          staffStatCards
        )}
      </div>

      <DashboardOverviewSections
        isAdmin={isAdmin}
        overview={overview}
        loading={loading}
        rangeLabel={isAdmin ? chartRangeLabel : 'Last 30 days'}
        userFilterActive={isAdmin && Boolean(filterUserId)}
        overdueCount={overdueCount}
        billingSummary={billingSummary}
        topDealers={topDealers}
        aging={aging}
        billingLoadFailed={billingLoadFailed}
        onOpenFiles={goToFiles}
        onOpenFile={(id) => navigate(`/files/${id}/edit`)}
        onOpenBilling={(mode) => navigate(mode === 'track' ? '/admin/billing?mode=track' : '/admin/billing')}
        footer={
          isAdmin ? null : (
            <div className="crm-chart-card crm-chart-card--staff-today crm-dash-wide">
              <div className="crm-chart-card-head">
                <div>
                  <h2 className="crm-chart-title">Today&apos;s new entries</h2>
                  <p className="crm-chart-sub">Table view — new files created today</p>
                </div>
                <span className="crm-chart-badge" title={formatFullCount(staffTodayFiles.length)}>
                  {formatCompactCount(staffTodayFiles.length)} new
                </span>
              </div>
              <div className="crm-chart-body crm-chart-body--table">
                <StaffTodayFilesTable files={staffTodayFiles} />
              </div>
            </div>
          )
        }
      />
      </div>

    </div>
  );
}
