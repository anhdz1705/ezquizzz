export default function Skeleton({ width, height, borderRadius = '8px', className = '' }) {
    return (
        <div 
            className={`skeleton-loading ${className}`}
            style={{
                width: width || '100%',
                height: height || '20px',
                borderRadius: borderRadius,
                background: 'linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%)',
                backgroundSize: '200% 100%',
                animation: 'skeleton-shimmer 1.5s infinite linear'
            }}
        />
    );
}

