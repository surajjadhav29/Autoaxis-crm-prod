import type { BillingPickFileFilters } from '@/types/dealerBilling.types';
import type { FileFilterDraft } from '@/types/file.types';
import type { User } from '@/types/user.types';
import { FILE_STATUSES } from '@/lib/constants';

function fileStatusChipLabel(status: string): string {
  return FILE_STATUSES.find((item) => item.value === status)?.label || status;
}

export const BILLING_DATE_PRESET_LABELS: Record<string, string> = {
  hour: 'Within 1 hour',
  today: 'Today',
  yesterday: 'Yesterday',
  '30d': 'Last 30 days',
};

function toChipDate(iso: string) {
  return iso.split('-').reverse().join('/');
}

/** Custom date range is valid only with both Start and End. */
export function normalizeBillingDateRange(filters: {
  dateFrom?: string;
  dateTo?: string;
  datePreset?: string;
}): { dateFrom: string; dateTo: string; datePreset: string } {
  const dateFrom = String(filters.dateFrom || '').trim();
  const dateTo = String(filters.dateTo || '').trim();
  if (dateFrom && dateTo) {
    const from = dateFrom <= dateTo ? dateFrom : dateTo;
    const to = dateFrom <= dateTo ? dateTo : dateFrom;
    return { dateFrom: from, dateTo: to, datePreset: '' };
  }
  return {
    dateFrom: '',
    dateTo: '',
    datePreset: String(filters.datePreset || '').trim(),
  };
}

export function billingDateFilterLabel(filters: BillingPickFileFilters): string {
  if (filters.datePreset) {
    return BILLING_DATE_PRESET_LABELS[filters.datePreset] || filters.datePreset;
  }
  // Only complete Start+End ranges (one-sided From/Until no longer applied).
  if (filters.dateFrom && filters.dateTo) {
    return `${toChipDate(filters.dateFrom)} – ${toChipDate(filters.dateTo)}`;
  }
  return '';
}

/** Default page size for billing file pick (BE max 200 per page). */
export const BILLING_FILES_PAGE_SIZE = 50;

/** Must match crm-backend dealerInvoiceFiles BILLING_FILES_PAGE_SIZE_MAX */
export const BILLING_FILES_PAGE_SIZE_MAX = 200;

export type BillingFilesRequestPayload = {
  page?: number;
  pageSize?: number;
  userIds?: string[];
  rtoNames?: string[];
  workTypes?: string[];
  statuses?: string[];
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  datePreset?: string;
  fileIds?: string[];
  billableIdsOnly?: boolean;
};

/** JSON body for POST /dealers/:id/files */
export function billingFiltersToApiPayload(
  filters: BillingPickFileFilters,
  {
    page,
    pageSize,
    fileIds,
    billableIdsOnly,
  }: {
    page?: number;
    pageSize?: number;
    fileIds?: string[];
    billableIdsOnly?: boolean;
  } = {}
): BillingFilesRequestPayload {
  const body: BillingFilesRequestPayload = {};
  if (page != null) body.page = page;
  if (pageSize != null) body.pageSize = pageSize;
  if (filters.userIds?.length) body.userIds = [...filters.userIds];
  if (filters.rtoNames?.length) body.rtoNames = [...filters.rtoNames];
  if (filters.workTypes?.length) body.workTypes = [...filters.workTypes];
  if (filters.statuses?.length) body.statuses = [...filters.statuses];
  if (filters.search?.trim()) body.search = filters.search.trim();

  const dates = normalizeBillingDateRange(filters);
  if (dates.dateFrom && dates.dateTo) {
    body.dateFrom = dates.dateFrom;
    body.dateTo = dates.dateTo;
  } else if (dates.datePreset) {
    body.datePreset = dates.datePreset;
  }

  if (fileIds?.length) body.fileIds = [...fileIds];
  if (billableIdsOnly) body.billableIdsOnly = true;
  return body;
}

/** Legacy GET query string when POST /dealers/:id/files is unavailable. */
export function billingPayloadToQueryParams(body: BillingFilesRequestPayload): Record<string, string> {
  const params: Record<string, string> = {};
  if (body.page != null) params.page = String(body.page);
  if (body.pageSize != null) params.pageSize = String(body.pageSize);
  if (body.userIds?.length) params.userId = body.userIds.join(',');
  if (body.rtoNames?.length) params.rtoName = body.rtoNames.join(',');
  if (body.workTypes?.length) params.workType = body.workTypes.join(',');
  if (body.statuses?.length) params.status = body.statuses.join(',');
  if (body.search) params.search = body.search;
  if (body.dateFrom) params.dateFrom = body.dateFrom;
  if (body.dateTo) params.dateTo = body.dateTo;
  if (body.datePreset) params.datePreset = body.datePreset;
  if (body.fileIds?.length) params.fileIds = body.fileIds.join(',');
  if (body.billableIdsOnly) params.billableIdsOnly = '1';
  return params;
}

/** @deprecated Use billingFiltersToApiPayload — POST body replaces query params. */
export function billingFiltersToApiParams(
  filters: BillingPickFileFilters,
  opts: { page?: number; pageSize?: number } = {}
) {
  return billingPayloadToQueryParams(billingFiltersToApiPayload(filters, opts));
}

export function billingFiltersToFileFilterDraft(filters: BillingPickFileFilters): FileFilterDraft {
  const dates = normalizeBillingDateRange(filters);
  return {
    userId: '',
    userIds: [...(filters.userIds || [])],
    rtoNames: filters.rtoNames || [],
    workType: '',
    workTypes: [...(filters.workTypes || [])],
    statuses: [...(filters.statuses || [])],
    dealerNames: [],
    dateFrom: dates.dateFrom,
    dateTo: dates.dateTo,
    datePreset: dates.datePreset,
    dateBasis: 'created',
  };
}

/** Same counting rules as File Records drawer badge (excludes search). */
export function billingDrawerFilterCount(filters: BillingPickFileFilters, isAdmin: boolean): number {
  const dateChip = billingDateFilterLabel(filters);
  return (
    (isAdmin ? filters.userIds?.length || 0 : 0) +
    (filters.rtoNames?.length || 0) +
    (filters.workTypes?.length || 0) +
    (filters.statuses?.length || 0) +
    (dateChip ? 1 : 0)
  );
}

export type BillingFilterChip = { key: string; label: string; onRemove: () => void };

export type BillingDrawerChipHandlers = {
  onRemoveUser: (userId: string) => void;
  onRemoveRto: (name: string) => void;
  onRemoveWorkType: (name: string) => void;
  /** Billing only — File Records drawer omits status chips. */
  onRemoveStatus?: (status: string) => void;
  onClearDate: () => void;
};

/** Applied drawer filters only (excludes top-bar search). */
export function buildBillingDrawerAppliedChips(
  filters: BillingPickFileFilters,
  users: User[],
  isAdmin: boolean,
  handlers: BillingDrawerChipHandlers
): BillingFilterChip[] {
  const dateChipLabel = billingDateFilterLabel(filters);

  return [
    ...(isAdmin ? filters.userIds || [] : []).map((id) => ({
      key: `user-${id}`,
      label: users.find((u) => u.id === id)?.fullName || 'User',
      onRemove: () => handlers.onRemoveUser(id),
    })),
    ...(filters.rtoNames || []).map((name) => ({
      key: `rto-${name}`,
      label: name,
      onRemove: () => handlers.onRemoveRto(name),
    })),
    ...(filters.workTypes || []).map((name) => ({
      key: `workType-${name}`,
      label: name,
      onRemove: () => handlers.onRemoveWorkType(name),
    })),
    ...(handlers.onRemoveStatus
      ? (filters.statuses || []).map((status) => ({
          key: `status-${status}`,
          label: fileStatusChipLabel(status),
          onRemove: () => handlers.onRemoveStatus?.(status),
        }))
      : []),
    dateChipLabel ? { key: 'date', label: dateChipLabel, onRemove: handlers.onClearDate } : null,
  ].filter((chip): chip is BillingFilterChip => Boolean(chip));
}

export function buildBillingFilterChips(
  filters: BillingPickFileFilters,
  users: User[],
  isAdmin: boolean,
  handlers: BillingDrawerChipHandlers & {
    onClearSearch: () => void;
  }
): BillingFilterChip[] {
  return [
    filters.search?.trim()
      ? {
          key: 'search',
          label: `Search: ${filters.search.trim()}`,
          onRemove: handlers.onClearSearch,
        }
      : null,
    ...buildBillingDrawerAppliedChips(filters, users, isAdmin, handlers),
  ].filter((chip): chip is BillingFilterChip => Boolean(chip));
}

function fileFilterDraftUserIds(draft: FileFilterDraft): string[] {
  if (draft.userIds?.length) return [...draft.userIds];
  if (draft.userId) return [draft.userId];
  return [];
}

function fileFilterDraftWorkTypes(draft: FileFilterDraft): string[] {
  if (draft.workTypes?.length) return [...draft.workTypes];
  if (draft.workType) return [draft.workType];
  return [];
}

function fileRecordsDateChipLabel(draft: FileFilterDraft): string {
  const label = billingDateFilterLabel({
    userIds: [],
    rtoNames: [],
    workTypes: [],
    statuses: [],
    search: '',
    dateFrom: draft.dateFrom,
    dateTo: draft.dateTo,
    datePreset: draft.datePreset,
  });
  if (!label) return '';
  return draft.dateBasis === 'status' ? `Status · ${label}` : label;
}

/** Drawer badge count on File Records (excludes search). */
export function fileRecordsDrawerFilterCount(draft: FileFilterDraft, isAdmin: boolean): number {
  const dateChip = fileRecordsDateChipLabel(draft);
  return (
    (isAdmin ? fileFilterDraftUserIds(draft).length : 0) +
    (draft.rtoNames?.length || 0) +
    fileFilterDraftWorkTypes(draft).length +
    (draft.dealerNames?.length || 0) +
    (draft.fieldAgentIds?.length || 0) +
    (dateChip ? 1 : 0)
  );
}

export type FileFilterDrawerChipHandlers = BillingDrawerChipHandlers & {
  onRemoveDealer: (name: string) => void;
  onRemoveFieldAgent?: (id: string) => void;
};

/** Selected filters block inside File Records drawer (excludes search). */
export function buildFileFilterDrawerAppliedChips(
  draft: FileFilterDraft,
  users: User[],
  isAdmin: boolean,
  handlers: FileFilterDrawerChipHandlers,
  fieldAgentOptions: Array<{ value: string; label: string }> = []
): BillingFilterChip[] {
  const filters: BillingPickFileFilters = {
    userIds: fileFilterDraftUserIds(draft),
    rtoNames: draft.rtoNames || [],
    workTypes: fileFilterDraftWorkTypes(draft),
    statuses: [],
    search: '',
    dateFrom: draft.dateFrom,
    dateTo: draft.dateTo,
    datePreset: draft.datePreset,
  };
  const chips = buildBillingDrawerAppliedChips(filters, users, isAdmin, handlers).map((chip) => {
    if (chip.key !== 'date') return chip;
    const label = fileRecordsDateChipLabel(draft);
    return label ? { ...chip, label } : chip;
  });
  return [
    ...chips,
    ...(draft.dealerNames || []).map((name) => ({
      key: `dealer-${name}`,
      label: name,
      onRemove: () => handlers.onRemoveDealer(name),
    })),
    ...(draft.fieldAgentIds || []).map((id) => ({
      key: `field-agent-${id}`,
      label: `Agent: ${fieldAgentOptions.find((opt) => opt.value === id)?.label || 'Unknown'}`,
      onRemove: () => handlers.onRemoveFieldAgent?.(id),
    })),
  ];
}
