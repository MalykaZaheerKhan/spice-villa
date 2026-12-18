import api from './axios';

export const getMenuItems = async (params = {}) => {
  const { data } = await api.get('/menu', { params });
  return data;
};

export const toggleDishAvailability = async (id, isAvailable) => {
  const { data } = await api.patch(`/menu/${id}/availability`, {
    is_available: isAvailable,
  });
  return data;
};