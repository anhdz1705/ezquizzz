import { createContext, useContext, useState, useEffect } from 'react';
import * as authService from '../api/authApi';
import { subscribeSession } from '@/shared/api/sessionCoordinator';

const AuthContext = createContext(null);
const REFRESH_INTERVAL_MS = 12 * 60 * 1000;

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let cancelled = false;
        const unsubscribe = subscribeSession((event) => {
            if (cancelled) return;
            if (event.type === 'session_cleared') setUser(null);
            if (event.type === 'session_updated' && event.user) setUser(event.user);
        });

        const refreshCurrentSession = async ({ initial = false } = {}) => {
            const stored = authService.getCurrentUser();
            const token = authService.getToken();

            if (!stored || !token) {
                if (stored || token) authService.logout();
                if (initial && !cancelled) {
                    setUser(null);
                    setLoading(false);
                }
                return;
            }

            if (initial && !cancelled) {
                setUser(stored);
            }

            try {
                const refreshedUser = await authService.refreshSession();
                if (!cancelled && refreshedUser) setUser(refreshedUser);
            } catch (err) {
                const isExplicitAuthRejection = err?.status === 401 || err?.status === 403;
                if (!cancelled && isExplicitAuthRejection) {
                    authService.logout();
                    setUser(null);
                }
            } finally {
                if (initial && !cancelled) setLoading(false);
            }
        };

        refreshCurrentSession({ initial: true });
        const intervalId = window.setInterval(() => {
            if (authService.getCurrentUser()) {
                refreshCurrentSession();
            }
        }, REFRESH_INTERVAL_MS);

        return () => {
            cancelled = true;
            unsubscribe();
            window.clearInterval(intervalId);
        };
    }, []);

    const login = async (email, password, role = 'student', options = {}) => {
        let userData;
        if (role === 'teacher') userData = await authService.loginTeacher(email, password);
        else if (role === 'admin') userData = await authService.loginAdmin(email, password);
        else userData = await authService.loginStudent(email, password, options);
        if (userData?.requiresTwoFactor) return userData;
        setUser(userData);
        return userData;
    };

    const verifyAdminTwoFactor = async (challengeToken, code) => {
        const userData = await authService.verifyAdminTwoFactorLogin(challengeToken, code);
        setUser(userData);
        return userData;
    };

    const register = async (name, email, password, role = 'student') => {
        if (role === 'teacher') {
            return authService.registerTeacher(name, email, password);
        }
        const userData = await authService.registerStudent(name, email, password);
        setUser(userData);
        return userData;
    };

    const verifyEmail = async (token) => {
        const userData = await authService.verifyEmail(token);
        setUser(userData);
        return userData;
    };

    const logout = () => {
        authService.logout();
        setUser(null);
    };

    const updateUser = (updates) => {
        setUser((current) => {
            const nextUser = { ...(current || {}), ...updates };
            localStorage.setItem('quizUser', JSON.stringify(nextUser));
            return nextUser;
        });
    };

    const changePassword = async (currentPassword, newPassword) => {
        const result = await authService.changePassword(currentPassword, newPassword);
        updateUser({ must_change_password: false, mustChangePassword: false });
        return result;
    };

    return (
        <AuthContext.Provider value={{ user, login, verifyAdminTwoFactor, register, verifyEmail, logout, updateUser, changePassword, loading }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within AuthProvider');
    return context;
}
