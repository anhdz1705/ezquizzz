const activeGuards = new Set();

export function registerNavigationGuard(guard) {
    activeGuards.add(guard);
    return () => activeGuards.delete(guard);
}

export function confirmActiveNavigation() {
    for (const guard of [...activeGuards]) {
        if (!guard()) return false;
    }
    return true;
}
