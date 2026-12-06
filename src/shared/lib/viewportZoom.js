/**
 * Trả về hệ số CSS zoom hiện đang áp dụng trên phần tử gốc (:root / html).
 * Khi desktop áp dụng zoom: 0.9, getBoundingClientRect() và window.innerWidth/Height
 * trả về tọa độ visual viewport đã nhân 0.9, trong khi phần tử position: fixed
 * đặt trong document.body lại tiếp tục chịu zoom 0.9 -> cần chia cho hệ số này
 * để chuyển về hệ tọa độ CSS layout chính xác.
 */
export function getEffectiveRootZoom() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return 1;
    const raw = window.getComputedStyle(document.documentElement).getPropertyValue('--app-zoom').trim();
    const parsed = Number.parseFloat(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function getZoomAdjustedRect(element) {
    const rect = element.getBoundingClientRect();
    const zoom = getEffectiveRootZoom();
    if (zoom === 1) {
        return {
            top: rect.top,
            right: rect.right,
            bottom: rect.bottom,
            left: rect.left,
            width: rect.width,
            height: rect.height,
        };
    }
    return {
        top: rect.top / zoom,
        right: rect.right / zoom,
        bottom: rect.bottom / zoom,
        left: rect.left / zoom,
        width: rect.width / zoom,
        height: rect.height / zoom,
    };
}

export function getZoomAdjustedViewport() {
    const zoom = getEffectiveRootZoom();
    const width = (typeof window !== 'undefined' ? window.innerWidth : 1280) || 1280;
    const height = (typeof window !== 'undefined' ? window.innerHeight : 720) || 720;
    return {
        width: width / zoom,
        height: height / zoom,
        zoom,
    };
}
