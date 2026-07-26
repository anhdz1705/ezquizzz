import { useLocation } from 'react-router-dom';

/** Hiển thị pathname+search và state.from hiện tại để test assert điều hướng. */
export default function LocationProbe() {
    const location = useLocation();
    return (
        <div data-testid="location-probe">
            {`${location.pathname}${location.search}||${location.state?.from || ''}`}
        </div>
    );
}
