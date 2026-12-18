import api from './axios';

export const getBills = async (params = {}) => {
  const { data } = await api.get('/billing', { params });
  return data;
};

export const generateBill = async (billPayload) => {
  const { data } = await api.post('/billing/generate', billPayload);
  return data;
};

export const payBill = async (id, paymentPayload) => {
  const { data } = await api.post(`/billing/${id}/pay`, paymentPayload);
  return data;
};