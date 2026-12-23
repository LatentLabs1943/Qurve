const configuredUrl = (import.meta.env.VITE_API_URL || (import.meta.env.PROD ? window.location.origin : 'http://localhost:8000')).replace(/\/+$/, '');

// Accept either the API origin or the complete /api URL in existing setups.
export const apiBaseUrl = configuredUrl.endsWith('/api') ? configuredUrl : `${configuredUrl}/api`;
