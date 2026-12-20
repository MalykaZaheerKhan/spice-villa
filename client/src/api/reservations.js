import api from './axios';

export const checkTableAvailability = async (availabilityPayload) => {
  const { data } = await api.post('/reservations/check', availabilityPayload);
  return data;
};

export const createReservation = async (reservationPayload) => {
  const { data } = await api.post('/reservations', reservationPayload);
  return data;
};

export const getReservations = async (params = {}) => {
  const { data } = await api.get('/reservations', { params });
  return data;
};

export const getReservationByRef = async (ref, phone) => {
  const { data } = await api.get(`/reservations/${encodeURIComponent(ref)}`, {
    params: { phone },
  });
  return data;
};

export const checkInReservation = async (checkInPayload) => {
  const { data } = await api.post('/reservations/checkin', checkInPayload);
  return data;
};

export const cancelReservation = async (id, reason = '', verification = {}) => {
  const { data } = await api.patch(`/reservations/${id}/cancel`, {
    cancel_reason: reason,
    ...verification,
  });
  return data;
};