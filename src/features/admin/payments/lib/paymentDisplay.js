const PAYMENT_PROVIDER_LABELS = {
    zalopay: 'ZaloPay',
};

export function formatPaymentProvider(provider) {
    const value = String(provider || '').trim();
    if (!value) return 'Không rõ';
    return PAYMENT_PROVIDER_LABELS[value.toLowerCase()] || value;
}
