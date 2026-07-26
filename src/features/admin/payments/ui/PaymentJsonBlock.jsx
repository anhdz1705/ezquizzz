export default function PaymentJsonBlock({ title, data }) {
    if (!data) return null;
    return (
        <details className="admin-payment-json">
            <summary>{title}</summary>
            <pre>{JSON.stringify(data, null, 2)}</pre>
        </details>
    );
}
