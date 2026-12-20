import api from './axios';

export const getMenuItems = async (params = {}) => {
  const { data } = await api.get('/menu', { params });
  return data;
};

export const getMenuCategories = async () => {
  const { data } = await api.get('/menu/categories');
  return data;
};

export const createMenuItem = async (payload) => {
  const { data } = await api.post('/menu', payload);
  return data;
};

export const updateMenuItem = async (id, payload) => {
  const { data } = await api.put(`/menu/${id}`, payload);
  return data;
};

export const toggleDishAvailability = async (id, isAvailable) => {
  const { data } = await api.patch(`/menu/${id}/availability`, {
    is_available: isAvailable,
  });
  return data;
};

export const deleteMenuItem = async (id) => {
  const { data } = await api.delete(`/menu/${id}`);
  return data;
};
