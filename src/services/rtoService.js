import api from '../lib/api';

export async function fetchRtos() {
  const { data } = await api.get('/rtos');
  return data.rtos || [];
}

export async function createRto(name) {
  const { data } = await api.post('/rtos', { name });
  return data.rto;
}

/** @returns {Promise<{ fileCount: number, agentCount?: number, canDelete: boolean, message: string }>} */
export async function fetchRtoUsage(id) {
  const { data } = await api.get(`/rtos/${id}/usage`);
  return data;
}

/** Custom (DB) RTOs only. Fails with 409 RTO_IN_USE when files or field agents use this RTO. */
export async function deleteRto(id) {
  const { data } = await api.delete(`/rtos/${id}`);
  return data;
}
