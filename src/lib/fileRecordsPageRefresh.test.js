import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  keepsFileRecordsPage,
  nextPageAfterFileRecordsMutation,
} from './fileRecordsPageRefresh.js';

const filesPageSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../pages/FilesPage.tsx'),
  'utf8'
);

function handlerBody(source, name) {
  const start = source.indexOf(`const ${name} =`);
  assert.notEqual(start, -1, `${name} not found`);
  const next = source.indexOf('\n  const ', start + 1);
  return source.slice(start, next === -1 ? undefined : next);
}

/** Mock File Records page state and the list refresh used after a row mutation. */
function createFileRecordsPage({ page = 5, isMobileList = false } = {}) {
  const state = { page, fetches: [] };
  const api = {
    updateFileStatus: async () => ({ ok: true }),
    updateFile: async () => ({ ok: true }),
    updateFileExpenses: async () => ({ ok: true }),
  };

  function refreshAfterMutation() {
    state.page = nextPageAfterFileRecordsMutation({
      isMobileList,
      currentPage: state.page,
    });
    state.fetches.push(state.page);
  }

  return {
    state,
    api,
    async changeStatus(id, status) {
      await api.updateFileStatus(id, status);
      refreshAfterMutation();
    },
    async changeAssign(id, userId) {
      await api.updateFile(id, { createdBy: userId });
      // Success path keeps the current rows and page. No page reset.
    },
    async savePrice(id, expenses) {
      await api.updateFileExpenses(id, expenses);
      refreshAfterMutation();
    },
  };
}

test('desktop page 5 stays on page 5 after a mutation refresh', () => {
  assert.equal(keepsFileRecordsPage(false), true);
  assert.equal(
    nextPageAfterFileRecordsMutation({ isMobileList: false, currentPage: 5 }),
    5
  );
});

test('status change in progress to done on page 5 keeps page 5', async () => {
  const list = createFileRecordsPage({ page: 5 });
  await list.changeStatus('file-1', 'done');
  assert.equal(list.state.page, 5);
  assert.deepEqual(list.state.fetches, [5]);
});

test('assign change on page 5 keeps page 5', async () => {
  const list = createFileRecordsPage({ page: 5 });
  await list.changeAssign('file-1', 'user-2');
  assert.equal(list.state.page, 5);
});

test('price save from the plus popup on page 5 keeps page 5', async () => {
  const list = createFileRecordsPage({ page: 5 });
  await list.savePrice('file-1', { puc: 100 });
  assert.equal(list.state.page, 5);
  assert.deepEqual(list.state.fetches, [5]);
});

test('FilesPage status, assign, and expense saves refresh the current page', () => {
  const status = handlerBody(filesPageSource, 'handleStatusChange');
  const objection = handlerBody(filesPageSource, 'handleConfirmObjection');
  const assign = handlerBody(filesPageSource, 'handleAssignChange');
  const expenses = handlerBody(filesPageSource, 'handleSaveExpenses');

  assert.match(status, /refreshCurrentPage\(\)/);
  assert.doesNotMatch(status, /reloadList\(\)/);

  assert.match(objection, /refreshCurrentPage\(\)/);
  assert.doesNotMatch(objection, /reloadList\(\)/);

  assert.match(expenses, /refreshCurrentPage\(\)/);
  assert.doesNotMatch(expenses, /reloadList\(\)/);

  // Assign success does not reload. A failed assign must not jump to page 1.
  assert.doesNotMatch(assign, /reloadList\(\)/);
  assert.match(assign, /refreshCurrentPage\(\)/);
});
