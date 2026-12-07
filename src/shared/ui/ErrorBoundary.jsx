import { Component } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import './ErrorBoundary.css';

export default class ErrorBoundary extends Component {
    state = {
        error: null,
    };

    static getDerivedStateFromError(error) {
        return { error };
    }

    componentDidCatch(error, errorInfo) {
        console.error('Frontend render boundary:', error, errorInfo);
    }

    componentDidUpdate(previousProps) {
        if (
            this.state.error
            && previousProps.resetKey !== this.props.resetKey
        ) {
            this.setState({ error: null });
        }
    }

    handleRetry = () => {
        this.setState({ error: null });
    };

    render() {
        if (!this.state.error) return this.props.children;

        const isAppBoundary = this.props.level === 'app';
        const title = isAppBoundary
            ? 'Ứng dụng đang gặp sự cố'
            : 'Khu vực này tạm thời gặp sự cố';
        const description = isAppBoundary
            ? 'Hệ thống không thể hiển thị trang này. Bạn có thể thử tải lại mà không làm thay đổi dữ liệu đã lưu.'
            : 'Một thành phần không thể hiển thị. Các dữ liệu đã lưu trước đó vẫn được giữ nguyên.';

        return (
            <main className="error-boundary" role="alert">
                <div className="error-boundary__card">
                    <span className="error-boundary__icon" aria-hidden="true">
                        <AlertTriangle size={28} />
                    </span>
                    <p className="error-boundary__eyebrow">Khôi phục an toàn</p>
                    <h1>{title}</h1>
                    <p>{description}</p>
                    <div className="error-boundary__actions">
                        <button type="button" onClick={this.handleRetry}>
                            <RotateCcw size={16} />
                            Thử hiển thị lại
                        </button>
                        <a href={this.props.fallbackHref || '/'}>
                            <Home size={16} />
                            Về trang an toàn
                        </a>
                    </div>
                </div>
            </main>
        );
    }
}
