import axios from 'axios';
import { apiBaseUrl } from './apiBaseUrl';

const api = axios.create({
    baseURL: apiBaseUrl,
    withCredentials: true,
    headers: {
        Accept: 'application/json',
    },
});

// Automatically attach token to every request
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export default api;
