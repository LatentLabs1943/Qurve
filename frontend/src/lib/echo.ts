import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { apiBaseUrl } from './apiBaseUrl';

declare global {
    interface Window {
        Pusher: any;
        Echo: any;
    }
}

// Required — Echo uses pusher-js internally for the Pusher protocol
window.Pusher = Pusher;

export const createEcho = () => import.meta.env.VITE_REVERB_APP_KEY ? new Echo({
    broadcaster: 'reverb',
    key: import.meta.env.VITE_REVERB_APP_KEY,
    wsHost: import.meta.env.VITE_REVERB_HOST || window.location.hostname,
    wsPort: Number(import.meta.env.VITE_REVERB_PORT || (window.location.protocol === 'https:' ? 443 : 8080)),
    wssPort: Number(import.meta.env.VITE_REVERB_PORT || 443),
    forceTLS: (import.meta.env.VITE_REVERB_SCHEME || window.location.protocol.replace(':', '')) === 'https',
    enabledTransports: ['ws', 'wss'],
    
    // Crucial for decoupled setup: Point to API for private channel auth
    authEndpoint: `${apiBaseUrl}/broadcasting/auth`,
    auth: {
        headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
            Accept: 'application/json',
        },
    },
}) : null;
