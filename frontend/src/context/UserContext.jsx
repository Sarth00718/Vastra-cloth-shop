import {preview} from '../boutique/catalog';
import { createContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';

export const userDataContext = createContext();

function UserContext({ children }) {
    const [user, setUser] = useState(null);
    const [admin, setAdmin] = useState(null);
    const [loading, setLoading] = useState(true);

    const getCurrentUser = async () => {
        const token = localStorage.getItem('token');
        if (preview || !token) {
            setUser(null);
            setAdmin(null);
            setLoading(false);
            return;
        }

        try {
            const result = await authService.getCurrentUser();
            setUser(result);
            // Automatically sync admin state if user is admin
            if (result && result.role === 'admin') {
                setAdmin({ email: result.email, role: 'admin' });
            } else {
                setAdmin(null);
            }
            return result;
        } catch (error) {
            if (error.response?.status === 401) {
                localStorage.removeItem('token');
            }
            // For all errors (including network errors), silently fall back to logged-out state.
            // The global api.js interceptor already shows a single consolidated toast.
            setUser(null);
            setAdmin(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        getCurrentUser();
    }, []);

    const value = { user, setUser, admin, setAdmin, getCurrentUser, loading };

    return (
        <userDataContext.Provider value={value}>
            {children}
        </userDataContext.Provider>
    );
}

export default UserContext; 