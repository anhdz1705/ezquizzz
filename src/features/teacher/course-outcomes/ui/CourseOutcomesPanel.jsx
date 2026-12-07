import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import * as api from '@/features/teacher/api';
import CourseList from './CourseList';
import CourseDetailView from './CourseDetailView';
import './CourseOutcomes.css';

export default function CourseOutcomesPanel() {
    const [courses, setCourses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedCourseId, setSelectedCourseId] = useState(null);

    const loadCourses = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await api.getCourses();
            setCourses(res?.courses || res?.data || (Array.isArray(res) ? res : []));
        } catch (err) {
            setError(err.message || 'Không thể tải danh sách học phần.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadCourses();
    }, [loadCourses]);

    if (loading && courses.length === 0) {
        return (
            <div style={{ textAlign: 'center', padding: '4rem 1rem', color: '#64748b' }}>
                <RefreshCw size={32} className="teacher-spin" style={{ margin: '0 auto 1rem' }} />
                <div>Đang nạp danh sách học phần & chuẩn đầu ra...</div>
            </div>
        );
    }

    if (error && courses.length === 0) {
        return (
            <div className="clo-panel">
                <div className="clo-alert clo-alert--danger">
                    <AlertCircle size={20} />
                    <div>{error}</div>
                    <button type="button" className="btn-secondary" onClick={loadCourses} style={{ marginLeft: 'auto' }}>
                        Thử lại
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div>
            {selectedCourseId ? (
                <CourseDetailView
                    courseId={selectedCourseId}
                    breadcrumbParent="Danh sách học phần"
                    onBack={() => {
                        setSelectedCourseId(null);
                        loadCourses();
                    }}
                />
            ) : (
                <CourseList
                    courses={courses}
                    onSelectCourse={(id) => setSelectedCourseId(id)}
                    onAddCourse={null}
                    onEditCourse={null}
                    onDeleted={null}
                />
            )}
        </div>
    );
}
