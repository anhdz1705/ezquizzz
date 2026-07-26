import './AppLoadingScreen.css';

export default function AppLoadingScreen() {
    return (
        <div className="app-loading" role="status" aria-live="polite" aria-label="Đang tải">
            <div className="app-loading__spinner" aria-hidden="true">
                <span />
                <span />
                <span />
            </div>
        </div>
    );
}
