import { create } from 'zustand';

interface AuthState {
    token: string | null;
    user: any | null;
    role: 'owner' | 'staff' | 'chef' | 'waiter' | 'manager' | 'admin' | null;
    restaurantId: number | null;
    setAuth: (token: string, user: any, role: string, restaurantId?: number) => void;
    logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
    token: localStorage.getItem('token'),
    user: JSON.parse(localStorage.getItem('user') || 'null'),
    role: localStorage.getItem('role') as AuthState['role'] || null,
    restaurantId: localStorage.getItem('restaurantId') ? parseInt(localStorage.getItem('restaurantId')!) : null,
    
    setAuth: (token, user, role, restaurantId = undefined) => {
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        localStorage.setItem('role', role);
        if (restaurantId != null) localStorage.setItem('restaurantId', restaurantId.toString());
        else localStorage.removeItem('restaurantId');
        
        set({ token, user, role: role as AuthState['role'], restaurantId: restaurantId ?? null });
    },
    
    logout: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('role');
        localStorage.removeItem('restaurantId');
        set({ token: null, user: null, role: null, restaurantId: null });
    }
}));
