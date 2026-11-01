import { Loader2, ShieldAlert, X } from 'lucide-react';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { formatDateTime } from '@/features/teacher/shared/lib/format';
import { securityEventLabel } from '../lib/securityMeta';
import { formatScoreOutOf100 } from '../lib/scoreFormat';
import ViolationBadge from './ViolationBadge';

export default function SecurityEventsModal({ detail, loading, onClose }) {
    if (!detail) return null;
    const attempt = detail.attempt || detail;
    const events = detail.events || [];
    const summary = attempt.securitySummary || {};

    return (
        <div className="qform-overlay">
            <div className="qform-modal teacher-security-modal">
                <div className="qform-modal__head">
                    <div>
                        <h2>Nhật ký chống gian lận</h2>
                        <p>
                            {attempt.studentName}
                            {attempt.studentCode ? ` (${attempt.studentCode})` : ''} • {attempt.studentEmail}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={20} />
                    </button>
                </div>
                <div className="qform-modal__body">
                    <div className="teacher-security-modal-summary">
                        <div><span>Điểm</span><strong>{formatScoreOutOf100(attempt.score)}</strong></div>
                        <div><span>Rời tab</span><strong>{summary.tabSwitchCount || 0}</strong></div>
                        <div><span>Copy</span><strong>{summary.copyCount || 0}</strong></div>
                        <div><span>Chuột phải</span><strong>{summary.rightClickCount || 0}</strong></div>
                        <div><span>Fullscreen</span><strong>{summary.fullscreenExits || 0}</strong></div>
                        <div><span>Mất tín hiệu</span><strong>{summary.presenceGapSeconds || 0}s</strong></div>
                        <div><span>Thiết bị khác</span><strong>{summary.concurrentSessionCount || 0}</strong></div>
                        <div><span>Mức</span><ViolationBadge level={attempt.violationLevel} /></div>
                    </div>

                    {loading ? (
                        <TeacherState icon={Loader2} title="Đang tải timeline..." spinning />
                    ) : events.length === 0 ? (
                        <TeacherState icon={ShieldAlert} title="Chưa có sự kiện được ghi nhận" />
                    ) : (
                        <div className="teacher-security-timeline">
                            {events.map((event) => (
                                <div key={event.id}>
                                    <span>{event.id}</span>
                                    <div>
                                        <strong>{securityEventLabel[event.eventType] || event.eventType}</strong>
                                        <small>{formatDateTime(event.eventTime)}</small>
                                        {event.metadata && Object.keys(event.metadata).length > 0 && (
                                            <code>{JSON.stringify(event.metadata)}</code>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
