import api from './axios';

export const createOrder = async (orderPayload) => {
  const { data } = await api.post('/orders', orderPayload);
  return data;
};

export const getOrders = async (params = {}) => {
  const { data } = await api.get('/orders', { params });
  return data;
};

export const updateOrderPayment = async (id, paymentPayload) => {
  const { data } = await api.patch(`/orders/${id}/payment`, paymentPayload);
  return data;
};