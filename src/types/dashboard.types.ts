/** GET /dashboard/overview. Fields marked "admin only" are never sent to staff. */
export interface DashboardOverview {
  range: { dateFrom: string; dateTo: string };
  today: {
    newFiles: number;
    completed: number;
    statusUpdates: number;
    /** admin only */
    invoices?: { count: number; amount: number };
  };
  flow: Array<{
    key: string;
    label: string;
    sub: string;
    created: number;
    completed: number;
    /** admin only */
    billed?: number;
  }>;
  flowTotals: { created: number; completed: number; billed?: number };
  attention: {
    stuckDays: number;
    stuckCount: number;
    stuckFiles: DashboardStuckFile[];
    unassignedOpen: number;
    /** admin only */
    zeroBillCompleted?: number;
    /** admin only — every unpaid billed file (any status except Paper Return) */
    readyToBill?: { files: number; amount: number };
    /** admin only — completed files with a bill, not on any invoice yet */
    readyToInvoice?: { files: number; amount: number };
  };
  pipeline: {
    pending: number;
    inProgress: number;
    objection: number;
    onHold: number;
    completed: number;
    paperReturn: number;
    open: number;
  };
  /** Open files grouped by how old their entry date is. */
  openAging: Array<{ key: string; label: string; count: number }>;
  /** Last 6 months, oldest first. Money fields admin only. */
  monthly: Array<{
    key: string;
    label: string;
    created: number;
    completed: number;
    billed?: number;
    invoiced?: number;
    received?: number;
  }>;
  /** Files completed in the selected range: days from entry date to completion. */
  turnaround: {
    completed: number;
    avgDays: number | null;
    within15: number;
    within15Pct: number | null;
  };
  /** admin only */
  team?: Array<{ id: string; name: string; created: number; completed: number; open: number; billed: number }>;
  /** admin only — billed work not yet invoiced */
  moneyJourney?: {
    inProgress: { files: number; amount: number };
    readyToInvoice: { files: number; amount: number };
  };
  rtoLoad: Array<{
    name: string;
    open: number;
    pending: number;
    inProgress: number;
    objection: number;
    onHold: number;
  }>;
  agentLoad: Array<{ id: string; name: string; rto: string; open: number; objection: number }>;
  workTypes: Array<{ name: string; count: number; avgDays: number | null; amount?: number }>;
  /** admin only */
  topDealersByBusiness?: Array<{ name: string; files: number; amount: number }>;
}

export interface DashboardStuckFile {
  id: string;
  fileNumber: string;
  vehicleNo: string;
  dealerName: string;
  rtoName: string;
  workType: string;
  status: string;
  statusLabel: string;
  days: number | null;
}

export interface DashboardBillingSummary {
  invoiceCount: number;
  invoiced: number;
  received: number;
  outstanding: number;
  openCount: number;
  partialCount: number;
  paidCount: number;
}

export interface DashboardAgingBucket {
  key: string;
  label: string;
  amount: number;
  invoices: number;
}

export interface DashboardTopDealerDue {
  dealerId: string;
  name: string;
  outstanding: number;
  unpaidInvoices: number;
  oldestUnpaidAt: string | null;
}
