import { useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    confirmActiveNavigation,
    registerNavigationGuard,
} from './navigationGuard';

export function useGuardedNavigate() {
    const navigate = useNavigate();

    return useCallback((to, options = {}) => {
        const { bypassGuard = false, ...navigateOptions } = options;
        if (!bypassGuard && !confirmActiveNavigation()) return false;
        navigate(to, navigateOptions);
        return true;
    }, [navigate]);
}

export function usePageLeaveGuard({ shouldBlock, message }) {
    const shouldBlockRef = useRef(shouldBlock);
    const messageRef = useRef(message);

    useEffect(() => {
        shouldBlockRef.current = shouldBlock;
        messageRef.current = message;
    }, [message, shouldBlock]);

    useEffect(() => {
        const confirmLeave = () => (
            !shouldBlockRef.current?.()
            || window.confirm(messageRef.current)
        );
        const unregister = registerNavigationGuard(confirmLeave);

        const warnBeforeUnload = (event) => {
            if (!shouldBlockRef.current?.()) return;
            event.preventDefault();
            event.returnValue = messageRef.current;
        };

        const warnLinkNavigation = (event) => {
            if (
                event.defaultPrevented
                || event.button !== 0
                || event.metaKey
                || event.ctrlKey
                || event.shiftKey
                || event.altKey
            ) return;

            const link = event.target.closest?.('a[href]');
            if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
            const href = link.getAttribute('href') || '';
            if (!href || href.startsWith('#')) return;
            if (confirmActiveNavigation()) return;

            event.preventDefault();
            event.stopPropagation();
        };

        window.addEventListener('beforeunload', warnBeforeUnload);
        document.addEventListener('click', warnLinkNavigation, true);
        return () => {
            unregister();
            window.removeEventListener('beforeunload', warnBeforeUnload);
            document.removeEventListener('click', warnLinkNavigation, true);
        };
    }, []);
}
