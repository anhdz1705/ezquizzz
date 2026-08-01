import { useEffect, useState } from 'react';
import { Activity, AlertTriangle, Loader2, Radio, Users } from 'lucide-react';
import { streamExamRoomMonitor } from '../api/reportsApi';

const violationLabel = {
    none: 'Bình thường',
    low: 'Thấp',
    medium: 'Trung bình',
    high: 'Cao',
};

function heartbeatLabel(seconds) {
    if (seconds == null) return 'Chưa có tín hiệu';
    if (seconds < 10) return 'Vừa cập nhật';
    return `Mất tín hiệu ${seconds}s`;
}

export default function ExamRoomMonitor({ quizId }) {
    const [snapshot, setSnapshot] = useState(null);
    const [connectionState, setConnectionState] = useState('connecting');

    useEffect(() => {
        const controller = new AbortController();
        let retryTimer;
        let stopped = false;

        const connect = async () => {
            setConnectionState('connecting');
            try {
                await streamExamRoomMonitor(quizId, {
                    signal: controller.signal,
                    onEvent: (event, data) => {
                        if (event === 'snapshot') {
                            setSnapshot(data);
                            setConnectionState('live');
                        }
                        if (event === 'error') setConnectionState('retrying');
                    },
                });
            } catch {
                if (!controller.signal.aborted) setConnectionState('retrying');
            } finally {
                if (!stopped) retryTimer = setTimeout(connect, 3000);
            }
        };

        connect();
        return () => {
            stopped = true;
            clearTimeout(retryTimer);
            controller.abort();
        };
    }, [quizId]);

    const students = snapshot?.students || [];
    const warningCount = students.filter((student) => (
        student.violationLevel !== 'none'
        || student.heartbeatGapSeconds == null
        || student.heartbeatGapSeconds > 30
    )).length;

    return (
        <section className="teacher-live-monitor">
            <div className="teacher-live-monitor__summary">
                <div>
                    <Users size={20} />
                    <span>Đang làm bài</span>
                    <strong>{snapshot?.activeCount ?? 0}</strong>
                </div>
                <div>
                    <AlertTriangle size={20} />
                    <span>Cần chú ý</span>
                    <strong>{warningCount}</strong>
                </div>
                <div className={`teacher-live-state is-${connectionState}`}>
                    {connectionState === 'connecting'
                        ? <Loader2 size={18} className="teacher-spin" />
                        : <Radio size={18} />}
                    <span>
                        {connectionState === 'live' ? 'Đang realtime' : 'Đang nối lại'}
                    </span>
                </div>
            </div>

            <div className="teacher-live-monitor__note">
                <Activity size={17} />
                Dữ liệu tiến độ, heartbeat và vi phạm tự cập nhật mỗi 3 giây.
            </div>

            <div className="qbank-table-container">
                <table className="qbank-table teacher-live-table">
                    <thead>
                        <tr>
                            <th>Học viên</th>
                            <th>Tiến độ</th>
                            <th>Rời tab</th>
                            <th>Mức vi phạm</th>
                            <th>Tín hiệu</th>
                        </tr>
                    </thead>
                    <tbody>
                        {students.map((student) => (
                            <tr key={student.attemptId}>
                                <td>
                                    <strong>{student.studentName}</strong>
                                    <small>{student.studentEmail}</small>
                                </td>
                                <td>
                                    <div className="teacher-live-progress">
                                        <span>
                                            {student.answeredCount}/{student.totalQuestions} câu
                                        </span>
                                        <div>
                                            <i style={{ width: `${student.progress}%` }} />
                                        </div>
                                    </div>
                                </td>
                                <td>{student.tabSwitchCount}</td>
                                <td>
                                    <span className={`teacher-live-violation is-${student.violationLevel}`}>
                                        {violationLabel[student.violationLevel] || student.violationLevel}
                                    </span>
                                </td>
                                <td className={student.heartbeatGapSeconds > 30 ? 'is-signal-lost' : ''}>
                                    {heartbeatLabel(student.heartbeatGapSeconds)}
                                </td>
                            </tr>
                        ))}
                        {snapshot && students.length === 0 && (
                            <tr>
                                <td colSpan="5" className="teacher-live-empty">
                                    Hiện chưa có học viên đang làm bài.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
                {!snapshot && (
                    <div className="teacher-live-loading">
                        <Loader2 size={22} className="teacher-spin" />
                        Đang lấy trạng thái phòng thi...
                    </div>
                )}
            </div>
        </section>
    );
}
