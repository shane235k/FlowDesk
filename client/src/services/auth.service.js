import api from './api.js';

export async function register(payload) {
  const { data } = await api.post('/auth/register', payload);
  return data.data;
}

export async function login(payload) {
  const { data } = await api.post('/auth/login', payload);
  return data.data;
}

export async function logout() {
  const { data } = await api.post('/auth/logout');
  return data.data;
}

export async function getMe() {
  const { data } = await api.get('/users/me');
  return data.data;
}

export async function updateProfile(payload) {
  const { data } = await api.patch('/users/me', payload);
  return data.data;
}

export async function changePassword(payload) {
  const { data } = await api.patch('/users/me/password', payload);
  return data.data;
}
