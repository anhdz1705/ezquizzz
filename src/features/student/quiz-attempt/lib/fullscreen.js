// Helper fullscreen đa trình duyệt — move nguyên văn từ QuizPlayPage (ARCH-023).

export function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement || null;
}

export function isFullscreenSupported(element = document.documentElement) {
    return Boolean(
        element?.requestFullscreen
        || element?.webkitRequestFullscreen
        || element?.msRequestFullscreen
    );
}

export function requestFullscreen(element) {
    const request =
        element.requestFullscreen ||
        element.webkitRequestFullscreen ||
        element.msRequestFullscreen;

    if (!request) {
        return Promise.reject(new Error('Trình duyệt không hỗ trợ chế độ toàn màn hình.'));
    }

    return request.call(element);
}

export function exitFullscreen() {
    const exit =
        document.exitFullscreen ||
        document.webkitExitFullscreen ||
        document.msExitFullscreen;

    if (!getFullscreenElement() || !exit) return Promise.resolve();
    return exit.call(document);
}
