import { createContext, useContext, useState, useEffect } from 'react';
import * as authService from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        try {
            const stored = authService.getCurrentUser();
            const token = authService.getToken();

            if (stored && token) {
                setUser(stored);
            } else if (stored || token) {
                authService.logout();
                setUser(null);
            }
        } finally {
            setLoading(false);
        }
    }, []);

    const login = async (email, password, role = 'student') => {
        let userData;
        if (role === 'teacher') userData = await authService.loginTeacher(email, password);
        else if (role === 'admin') userData = await authService.loginAdmin(email, password);
        else userData = await authService.loginStudent(email, password);
        setUser(userData);
        return userData;
    };

    const loginWithGoogle = async (credential) => {
        const userData = await authService.loginWithGoogle(credential);
        setUser(userData);
        return userData;
    };

    const register = async (name, email, password) => {
        const userData = await authService.registerStudent(name, email, password);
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

    return (
        <AuthContext.Provider value={{ user, login, loginWithGoogle, register, logout, updateUser, loading }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within AuthProvider');
    return context;
}



