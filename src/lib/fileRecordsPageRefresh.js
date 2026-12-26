/**
 * File Records list refresh after a row mutation (status, assign, expenses).
 * Desktop pagination must keep the current page. Mobile infinite lists still
 * reset, because rows are appended page by page.
 */
export function nextPageAfterFileRecordsMutation({ isMobileList, currentPage }) {
  const page = Math.max(1, Number(currentPage) || 1);
  if (isMobileList) return 1;
  return page;
}

/** True when the desktop list should re-fetch the same page instead of jumping to page 1. */
export function keepsFileRecordsPage(isMobileList) {
  return !isMobileList;
}
