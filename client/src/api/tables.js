import api from './axios';

export const getTables = async () => {
  const { data } = await api.get('/tables');
  return data;
};

export const seatWalkInTable = async (id, walkInPayload) => {
  const { data } = await api.post(`/tables/${id}/seat`, walkInPayload);
  return data;
};

export const updateTableStatus = async (id, status) => {
  const { data } = await api.patch(`/tables/${id}/status`, { status });
  return data;
};