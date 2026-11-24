import { Fragment, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
    ArrowDown,
    ArrowUp,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Edit3,
    Loader2,
    Plus,
    Sparkles,
    Target,
    Trash2,
    X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import ConfirmModal from '@/shared/ui/ConfirmModal';

const BLOOM_LEVELS = [
    { value: 'remember', shortCode: 'C1', label: 'C1 - Nhớ (Remember)', shortLabel: 'Nhớ', color: '#64748b' },
    { value: 'understand', shortCode: 'C2', label: 'C2 - Hiểu (Understand)', shortLabel: 'Hiểu', color: '#0284c7' },
    { value: 'apply', shortCode: 'C3', label: 'C3 - Vận dụng (Apply)', shortLabel: 'Vận dụng', color: '#059669' },
    { value: 'analyze', shortCode: 'C4', label: 'C4 - Phân tích (Analyze)', shortLabel: 'Phân tích', color: '#d97706' },
    { value: 'evaluate', shortCode: 'C5', label: 'C5 - Đánh giá (Evaluate)', shortLabel: 'Đánh giá', color: '#7c3aed' },
    { value: 'create', shortCode: 'C6', label: 'C6 - Sáng tạo (Create)', shortLabel: 'Sáng tạo', color: '#db2777' },
];

const DOMAINS = [
    { value: 'cognitive', label: 'Nhận thức (Cognitive)', shortLabel: 'Nhận thức', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
    { value: 'skill', label: 'Kỹ năng (Skill)', shortLabel: 'Kỹ năng', color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
    { value: 'attitude', label: 'Thái độ (Attitude)', shortLabel: 'Thái độ', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
];

const DEFAULT_RUBRIC_LEVELS = [
    {
        level: 1,
        code: 'L1',
        label: 'Mức 1 - Chưa đạt',
        min_percent: 0,
        max_percent: 39.99,
        tone: 'danger',
        color: '#dc2626',
        bg: '#fef2f2',
        border: '#fecaca',
        description: 'Chưa nắm vững kiến thức nền tảng và chưa đáp ứng yêu cầu tối thiểu của chuẩn đầu ra.',
    },
    {
        level: 2,
        code: 'L2',
        label: 'Mức 2 - Đạt tối thiểu',
        min_percent: 40,
        max_percent: 54.99,
        tone: 'warning',
        color: '#d97706',
        bg: '#fffbeb',
        border: '#fde68a',
        description: 'Nhận biết được kiến thức cơ bản nhưng vận dụng vào bài toán thực tế còn hạn chế.',
    },
    {
        level: 3,
        code: 'L3',
        label: 'Mức 3 - Đạt chuẩn',
        min_percent: 55,
        max_percent: 79.99,
        tone: 'info',
        color: '#2563eb',
        bg: '#eff6ff',
        border: '#bfdbfe',
        description: 'Hiểu rõ và vận dụng tốt kiến thức của chuẩn đầu ra để giải quyết các bài toán chuẩn.',
    },
    {
        level: 4,
        code: 'L4',
        label: 'Mức 4 - Xuất sắc',
        min_percent: 80,
        max_percent: 100,
        tone: 'success',
        color: '#059669',
        bg: '#ecfdf5',
        border: '#a7f3d0',
        description: 'Làm chủ hoàn toàn chuẩn đầu ra, phân tích và giải quyết chính xác các tình huống vận dụng cao.',
    },
];

const GENERIC_RUBRIC_DESCRIPTIONS = new Set(DEFAULT_RUBRIC_LEVELS.map((l) => l.description));

function buildContextualRubricDescriptions(cloDescription = '', bloomLevel = 'understand') {
    const cleanTopic = String(cloDescription || '')
        .trim()
        .replace(/[.!?]+$/, '');
    if (!cleanTopic) {
        return DEFAULT_RUBRIC_LEVELS.map((l) => l.description);
    }

    const topicLower = cleanTopic.toLowerCase();
    // Đặc thù hóa cho các CLO phổ biến về Cơ sở dữ liệu / Công nghệ thông tin
    if (topicLower.includes('mô hình dữ liệu quan hệ') || topicLower.includes('quan hệ')) {
        return [
            'Chưa phân biệt được các khái niệm bảng (quan hệ), bộ (tuple), thuộc tính và khóa trong mô hình dữ liệu quan hệ.',
            'Nhận biết được khái niệm bảng, khóa chính (Primary Key) và khóa ngoại (Foreign Key), nhưng còn nhầm lẫn khi xác định ràng buộc toàn vẹn.',
            'Hiểu rõ bản chất mô hình quan hệ, xác định đúng khóa chính, khóa ngoại, các ràng buộc toàn vẹn thực thể và tham chiếu trên lược đồ CSDL.',
            'Làm chủ hoàn toàn lý thuyết mô hình quan hệ và đại số quan hệ; chuyển đổi chuẩn xác từ mô hình thực thể liên kết (ERD) sang lược đồ quan hệ tối ưu.',
        ];
    }
    if (topicLower.includes('sql') || topicLower.includes('truy vấn')) {
        return [
            'Chưa viết đúng cú pháp lệnh SELECT - FROM - WHERE cơ bản; câu lệnh lỗi cú pháp hoặc không lấy được dữ liệu trên bảng đơn.',
            'Viết được câu lệnh truy vấn, lọc điều kiện và sắp xếp dữ liệu trên 1 bảng đơn, nhưng còn sai sót khi kết nối nhiều bảng (JOIN).',
            'Vận dụng thành thạo INNER/LEFT JOIN nhiều bảng, gom nhóm GROUP BY - HAVING và các hàm tổng hợp (COUNT, SUM, AVG) để giải quyết bài toán truy vấn chuẩn.',
            'Làm chủ các truy vấn lồng nhau (Subquery, EXISTS), phép chia quan hệ và tối ưu hóa câu lệnh SQL cho các yêu cầu thống kê dữ liệu phức tạp.',
        ];
    }
    if (topicLower.includes('3nf') || topicLower.includes('chuẩn hóa')) {
        return [
            'Chưa xác định được phụ thuộc hàm (Functional Dependency) và chưa nhận diện được hiện tượng dư thừa hay dị thường dữ liệu.',
            'Xác định được phụ thuộc hàm cơ bản và đưa được lược đồ về dạng chuẩn 1NF, 2NF nhưng còn sót phụ thuộc bắc cầu khi lên 3NF.',
            'Phân tích đúng bao đóng thuộc tính, tìm khóa tối tiểu và chuẩn hóa lược đồ cơ sở dữ liệu đạt chuẩn 3NF bảo toàn thông tin.',
            'Phân tích toàn diện các phụ thuộc hàm phức tạp, chuẩn hóa đạt 3NF/BCNF, bảo toàn phụ thuộc hàm và thiết kế lược đồ CSDL tối ưu cho hệ thống thực tế.',
        ];
    }

    // Sinh mô tả chuyên biệt theo Bậc nhận thức Bloom + Nội dung CLO
    switch (bloomLevel) {
        case 'remember':
            return [
                `Chưa nhớ hoặc nhận diện sai các thuật ngữ, định nghĩa cốt lõi thuộc phạm vi "${cleanTopic}".`,
                `Nhận biết và liệt kê được một phần khái niệm cơ bản về "${cleanTopic}", nhưng còn thiếu chính xác ở các chi tiết quan trọng.`,
                `Trình bày đúng, đầy đủ các khái niệm, quy tắc và thuật ngữ chuẩn thuộc nội dung "${cleanTopic}".`,
                `Nắm vững toàn diện hệ thống lý thuyết và liên kết chính xác các khái niệm thuộc phạm vi "${cleanTopic}".`,
            ];
        case 'apply':
            return [
                `Chưa áp dụng được quy trình, công thức hoặc cú pháp cơ bản để giải quyết yêu cầu "${cleanTopic}".`,
                `Thực hiện được các bước cơ bản theo mẫu có sẵn đối với "${cleanTopic}", nhưng còn lúng túng khi bài toán thay đổi tham số.`,
                `Vận dụng đúng phương pháp, công cụ để giải quyết chính xác các bài toán thực hành chuẩn thuộc nội dung "${cleanTopic}".`,
                `Vận dụng linh hoạt, tối ưu hóa cách giải quyết và xử lý chính xác các tình huống thực tế nâng cao của "${cleanTopic}".`,
            ];
        case 'analyze':
        case 'evaluate':
        case 'create':
            return [
                `Chưa phân tích được cấu trúc bài toán và chưa xác định được các thành phần cốt lõi trong "${cleanTopic}".`,
                `Bước đầu nhận diện được các yếu tố chính của "${cleanTopic}", nhưng phân tích mối quan hệ/ràng buộc còn thiếu chặt chẽ.`,
                `Phân tích đúng bản chất, đánh giá chính xác các ràng buộc kỹ thuật và giải quyết trọn vẹn yêu cầu "${cleanTopic}".`,
                `Phân tích sâu sắc các trường hợp biên phức tạp, phát hiện điểm nghẽn và đề xuất giải pháp thiết kế tối ưu cho "${cleanTopic}".`,
            ];
        case 'understand':
        default:
            return [
                `Chưa nắm được khái niệm nền tảng và chưa giải thích được nguyên lý cơ bản của "${cleanTopic}".`,
                `Nhận diện và mô tả lại được các ý chính về "${cleanTopic}", nhưng giải thích bản chất hoặc lấy ví dụ minh họa còn hạn chế.`,
                `Hiểu rõ bản chất, giải thích chính xác nguyên lý hoạt động và phân biệt được các trường hợp áp dụng của "${cleanTopic}".`,
                `Hiểu sâu sắc, tổng hợp và liên hệ linh hoạt kiến thức "${cleanTopic}" để lý giải chính xác các bài toán mở rộng.`,
            ];
    }
}

function getNormalizedRubricLevels(rawLevels, cloContext = null) {
    const contextualDescriptions = cloContext
        ? buildContextualRubricDescriptions(cloContext.description, cloContext.bloom_level)
        : null;

    if (!Array.isArray(rawLevels) || rawLevels.length < 2) {
        return DEFAULT_RUBRIC_LEVELS.map((item, idx) => ({
            ...item,
            description: contextualDescriptions ? contextualDescriptions[idx] : item.description,
        }));
    }

    const isAllGeneric = rawLevels.every(
        (item) => !item?.description || GENERIC_RUBRIC_DESCRIPTIONS.has(String(item.description).trim())
    );

    return rawLevels.map((item, idx) => {
        const fallback = DEFAULT_RUBRIC_LEVELS[Math.min(idx, DEFAULT_RUBRIC_LEVELS.length - 1)];
        const description =
            isAllGeneric && contextualDescriptions
                ? contextualDescriptions[Math.min(idx, contextualDescriptions.length - 1)]
                : (item.description ?? fallback.description);
        return {
            level: Number(item.level || idx + 1),
            code: item.code || fallback.code,
            label: item.label || fallback.label,
            min_percent: Number(item.min_percent ?? fallback.min_percent),
            max_percent: Number(item.max_percent ?? fallback.max_percent),
            tone: item.tone || fallback.tone,
            color: fallback.color,
            bg: fallback.bg,
            border: fallback.border,
            description,
        };
    });
}

export default function CloManagementTab({ course, clos, canManageSyllabus: canManageProp, onRefresh }) {
    const canManageSyllabus = canManageProp !== undefined ? canManageProp : course?.can_manage_syllabus !== false;
    const [localClos, setLocalClos] = useState(clos || []);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingClo, setEditingClo] = useState(null);
    const [reordering, setReordering] = useState(false);
    const [deleteTargetClo, setDeleteTargetClo] = useState(null);
    const [deletingClo, setDeletingClo] = useState(false);
    const [expandedRubricCloId, setExpandedRubricCloId] = useState(null);

    // Keep localClos in sync when parent clos prop updates
    useEffect(() => {
        setLocalClos(clos || []);
    }, [clos]);

    const handleAdd = () => {
        setEditingClo(null);
        setModalOpen(true);
    };

    const handleEdit = (clo) => {
        setEditingClo(clo);
        setModalOpen(true);
    };

    const handleDelete = (clo) => {
        setDeleteTargetClo(clo);
    };

    const handleConfirmDeleteClo = async () => {
        if (!deleteTargetClo) return;
        setDeletingClo(true);
        try {
            const res = await api.deleteClo(deleteTargetClo.id);
            if (res.action === 'deactivated' || res.deactivated) {
                toast.info(`CLO ${deleteTargetClo.code} đã liên kết với câu hỏi/bài thi nên được chuyển sang trạng thái "Ngừng dùng".`);
            } else {
                toast.success(`Đã xóa CLO ${deleteTargetClo.code}!`);
            }
            setDeleteTargetClo(null);
            onRefresh();
        } catch (err) {
            toast.error(err.message || 'Lỗi khi xóa CLO.');
        } finally {
            setDeletingClo(false);
        }
    };

    const handleMove = async (index, direction) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= localClos.length || reordering) return;

        // 1. Optimistic local state update (INSTANT visual feedback)
        const reordered = [...localClos];
        const [movedItem] = reordered.splice(index, 1);
        reordered.splice(targetIndex, 0, movedItem);
        setLocalClos(reordered);

        // 2. Call backend reorder endpoint
        const orderedIds = reordered.map((c) => c.id);
        setReordering(true);
        try {
            const res = await api.reorderClos(course.id, orderedIds);
            if (res?.clos && Array.isArray(res.clos)) {
                setLocalClos(res.clos);
            }
            onRefresh();
        } catch (err) {
            // Revert back on error
            setLocalClos(clos);
            toast.error(err.message || 'Không thể cập nhật thứ tự chuẩn đầu ra.');
        } finally {
            setReordering(false);
        }
    };

    return (
        <div className="clo-tab-pane">
            {/* Slim Action Bar: Gọn nhẹ, không lặp lại tiêu đề dài dòng */}
            <div className="clo-slim-toolbar">
                <div className="clo-slim-toolbar__left">
                    <span className="clo-slim-toolbar__title">
                        Danh sách chuẩn đầu ra ({localClos.length})
                    </span>
                    {localClos.length > 0 && (
                        <div className="clo-slim-toolbar__badges">
                            <span className="clo-slim-pill">
                                {localClos.filter((c) => c.is_core).length} cốt lõi
                            </span>
                            <span className="clo-slim-pill">
                                Đạt tối thiểu ≥ {course.student_threshold ?? 50}%
                            </span>
                        </div>
                    )}
                </div>

                {canManageSyllabus && (
                    <button type="button" className="clo-btn-compact-primary" onClick={handleAdd}>
                        <Plus size={14} />
                        Thêm CLO
                    </button>
                )}
            </div>

            {localClos.length === 0 ? (
                <div className="portal-empty-state clo-empty-state">
                    <Target size={40} className="clo-empty-icon" />
                    <h4>Chưa có chuẩn đầu ra nào</h4>
                    <p>
                        {canManageSyllabus
                            ? 'Hãy định nghĩa các CLO (CLO1, CLO2, CLO3...) theo đề cương chi tiết học phần.'
                            : 'Phòng Đào tạo & Khảo thí hiện chưa ban hành danh sách chuẩn đầu ra (CLO) cho học phần này.'}
                    </p>
                    {canManageSyllabus && (
                        <button type="button" className="clo-empty-cta-btn" onClick={handleAdd}>
                            <Plus size={16} />
                            <span>Thêm CLO đầu tiên</span>
                        </button>
                    )}
                </div>
            ) : (
                <>
                    {/* Desktop Table View (ẩn trên mobile <= 768px) */}
                    <div className="clo-table-container clo-desktop-only">
                        <table className="clo-clos-table" aria-label="Danh sách chuẩn đầu ra">
                            <thead>
                                <tr>
                                    <th style={{ width: '65px', textAlign: 'center' }}>Thứ tự</th>
                                    <th style={{ width: '130px', textAlign: 'left' }}>Mã CLO</th>
                                    <th style={{ textAlign: 'left' }}>Mô tả chuẩn đầu ra</th>
                                    <th style={{ width: '120px', textAlign: 'center' }}>Miền năng lực</th>
                                    <th style={{ width: '145px', textAlign: 'center' }}>Bậc Bloom</th>
                                    <th style={{ width: '110px', textAlign: 'center' }}>Ngưỡng đạt</th>
                                    <th style={{ width: '105px', textAlign: 'center' }}>Trạng thái</th>
                                    {canManageSyllabus && (
                                        <th style={{ width: '90px', textAlign: 'center' }}>Thao tác</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                {localClos.map((clo, idx) => {
                                    const bloomInfo = BLOOM_LEVELS.find((b) => b.value === clo.bloom_level);
                                    const domainInfo = DOMAINS.find((d) => d.value === clo.domain);
                                    const isRubricOpen = expandedRubricCloId === clo.id;
                                    const rubricLevels = getNormalizedRubricLevels(clo.rubric_levels, clo);

                                    return (
                                        <Fragment key={clo.id}>
                                            <tr
                                                className={`clo-main-row ${isRubricOpen ? 'is-rubric-expanded' : ''}`}
                                                style={{ opacity: clo.is_active ? 1 : 0.6 }}
                                            >
                                                {/* Reorder Up/Down Arrows */}
                                                <td style={{ textAlign: 'center' }}>
                                                    {canManageSyllabus ? (
                                                        <div className="clo-order-controls">
                                                            <button
                                                                type="button"
                                                                className="clo-order-btn"
                                                                disabled={idx === 0 || reordering}
                                                                onClick={() => handleMove(idx, -1)}
                                                                title={idx === 0 ? 'Đã ở vị trí đầu' : 'Chuyển lên trên'}
                                                                aria-label={`Chuyển ${clo.code} lên trên`}
                                                            >
                                                                <ArrowUp size={13} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="clo-order-btn"
                                                                disabled={idx === localClos.length - 1 || reordering}
                                                                onClick={() => handleMove(idx, 1)}
                                                                title={idx === localClos.length - 1 ? 'Đã ở vị trí cuối' : 'Chuyển xuống dưới'}
                                                                aria-label={`Chuyển ${clo.code} xuống dưới`}
                                                            >
                                                                <ArrowDown size={13} />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <span style={{ color: '#64748b', fontSize: 12, fontWeight: 600 }}>#{idx + 1}</span>
                                                    )}
                                                </td>

                                                {/* Mã CLO & Core badge */}
                                                <td>
                                                    <div className="clo-code-wrapper">
                                                        <span className="clo-code-pill">{clo.code}</span>
                                                        {clo.is_core && (
                                                            <span className="clo-core-badge" title="Chuẩn đầu ra cốt lõi (Core CLO)">
                                                                Cốt lõi
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* Mô tả + Nút mở ngăn kéo Rubric 4 mức tinh tế */}
                                                <td style={{ textAlign: 'left' }}>
                                                    <div className="clo-desc-row-inline">
                                                        <div className="clo-desc-text">
                                                            {clo.description}
                                                        </div>
                                                        <button
                                                            type="button"
                                                            className={`clo-rubric-toggle-pill ${isRubricOpen ? 'is-open' : ''}`}
                                                            onClick={() => setExpandedRubricCloId(isRubricOpen ? null : clo.id)}
                                                            aria-expanded={isRubricOpen}
                                                        >
                                                            <Sparkles size={11} />
                                                            <span>{isRubricOpen ? 'Thu gọn Rubric' : 'Rubric 4 mức'}</span>
                                                            {isRubricOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                                        </button>
                                                    </div>
                                                </td>

                                                {/* Miền năng lực */}
                                                <td style={{ textAlign: 'center' }}>
                                                    <span
                                                        className="clo-domain-tag"
                                                        style={{
                                                            color: domainInfo?.color || '#475569',
                                                            backgroundColor: domainInfo?.bg || '#f8fafc',
                                                            borderColor: domainInfo?.border || '#e2e8f0',
                                                        }}
                                                    >
                                                        {domainInfo?.shortLabel || domainInfo?.label || 'Nhận thức'}
                                                    </span>
                                                </td>

                                                {/* Thang đo Bloom */}
                                                <td style={{ textAlign: 'center' }}>
                                                    {bloomInfo ? (
                                                        <span
                                                            className="clo-bloom-tag"
                                                            style={{
                                                                '--clo-bloom-color': bloomInfo.color,
                                                            }}
                                                            title={bloomInfo.label}
                                                        >
                                                            <strong>{clo.level_text ? clo.level_text.split(' - ')[0] : bloomInfo.shortCode}</strong>
                                                            <span style={{ opacity: 0.85, marginLeft: 4 }}>• {bloomInfo.shortLabel}</span>
                                                        </span>
                                                    ) : (
                                                        <span className="clo-bloom-tag clo-bloom-tag--default">
                                                            {clo.level_text || 'Chưa gán'}
                                                        </span>
                                                    )}
                                                </td>

                                                {/* Ngưỡng SV θ */}
                                                <td style={{ textAlign: 'center' }}>
                                                    <span className="clo-threshold-badge">
                                                        ≥ {clo.threshold !== null && clo.threshold !== undefined ? clo.threshold : (course.student_threshold || 50)}%
                                                    </span>
                                                </td>

                                                {/* Trạng thái */}
                                                <td style={{ textAlign: 'center' }}>
                                                    <span className={`clo-status-tag ${clo.is_active ? 'is-active' : 'is-archived'}`}>
                                                        {clo.is_active ? 'Áp dụng' : 'Tạm ngưng'}
                                                    </span>
                                                </td>

                                                {/* Thao tác */}
                                                {canManageSyllabus && (
                                                    <td style={{ textAlign: 'center' }}>
                                                        <div className="clo-actions-centered">
                                                            <button
                                                                type="button"
                                                                className="clo-action-btn"
                                                                onClick={() => handleEdit(clo)}
                                                                title="Chỉnh sửa CLO"
                                                                aria-label={`Sửa ${clo.code}`}
                                                            >
                                                                <Edit3 size={13} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="clo-action-btn clo-action-btn--danger"
                                                                onClick={() => handleDelete(clo)}
                                                                title="Xóa CLO"
                                                                aria-label={`Xóa ${clo.code}`}
                                                            >
                                                                <Trash2 size={13} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>

                                            {/* Ngăn kéo Rubric 4 mức trải ngang toàn bảng (không làm giãn lệch ô mô tả) */}
                                            {isRubricOpen && (
                                                <tr className="clo-rubric-drawer-row">
                                                    <td colSpan={canManageSyllabus ? 8 : 7}>
                                                        <div className="clo-rubric-drawer">
                                                            <div className="clo-rubric-drawer__head">
                                                                <div className="clo-rubric-drawer__title">
                                                                    <Sparkles size={13} />
                                                                    <strong>Thang đánh giá năng lực Rubric 4 mức — [{clo.code}] {clo.description}</strong>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    className="clo-rubric-drawer__close"
                                                                    onClick={() => setExpandedRubricCloId(null)}
                                                                >
                                                                    <span>Đóng</span>
                                                                    <X size={12} />
                                                                </button>
                                                            </div>
                                                            <div className="clo-rubric-cards-grid">
                                                                {rubricLevels.map((lvl) => (
                                                                    <div
                                                                        key={lvl.level}
                                                                        className={`clo-rubric-level-card is-level-${lvl.level}`}
                                                                        style={{
                                                                            '--rubric-color': lvl.color,
                                                                            '--rubric-bg': lvl.bg,
                                                                            '--rubric-border': lvl.border,
                                                                        }}
                                                                    >
                                                                        <div className="clo-rubric-level-card__top">
                                                                            <span className="clo-rubric-level-card__badge">{lvl.label}</span>
                                                                            <span className="clo-rubric-level-card__range">
                                                                                {lvl.min_percent}% – {Math.round(lvl.max_percent)}%
                                                                            </span>
                                                                        </div>
                                                                        <p className="clo-rubric-level-card__desc">{lvl.description}</p>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Cards View (hiển thị trên mobile <= 768px giống ComponentsTab) */}
                    <div className="clo-mobile-card-list clo-mobile-only">
                        {localClos.map((clo, idx) => {
                            const bloomInfo = BLOOM_LEVELS.find((b) => b.value === clo.bloom_level);
                            const domainInfo = DOMAINS.find((d) => d.value === clo.domain);

                            return (
                                <div key={clo.id} className="clo-mobile-item-card" style={{ opacity: clo.is_active ? 1 : 0.65 }}>
                                    <div className="clo-mobile-item-card__head">
                                        <div className="clo-code-wrapper">
                                            <span className="clo-code-pill clo-code-pill--lg">{clo.code}</span>
                                            {clo.is_core && <span className="clo-core-badge">Cốt lõi</span>}
                                            <span className={`clo-status-tag ${clo.is_active ? 'is-active' : 'is-archived'}`}>
                                                {clo.is_active ? 'Áp dụng' : 'Tạm ngưng'}
                                            </span>
                                        </div>

                                        {canManageSyllabus && (
                                            <div className="clo-mobile-item-card__actions">
                                                <div className="clo-order-controls">
                                                    <button
                                                        type="button"
                                                        className="clo-order-btn"
                                                        disabled={idx === 0 || reordering}
                                                        onClick={() => handleMove(idx, -1)}
                                                        title="Chuyển lên"
                                                        aria-label={`Chuyển ${clo.code} lên`}
                                                    >
                                                        <ArrowUp size={13} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="clo-order-btn"
                                                        disabled={idx === localClos.length - 1 || reordering}
                                                        onClick={() => handleMove(idx, 1)}
                                                        title="Chuyển xuống"
                                                        aria-label={`Chuyển ${clo.code} xuống`}
                                                    >
                                                        <ArrowDown size={13} />
                                                    </button>
                                                </div>
                                                <button
                                                    type="button"
                                                    className="clo-btn-icon-action"
                                                    onClick={() => handleEdit(clo)}
                                                    title="Chỉnh sửa CLO"
                                                    aria-label={`Sửa ${clo.code}`}
                                                >
                                                    <Edit3 size={15} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="clo-btn-icon-action is-danger"
                                                    onClick={() => handleDelete(clo)}
                                                    title="Xóa CLO"
                                                    aria-label={`Xóa ${clo.code}`}
                                                >
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    <p className="clo-mobile-item-card__desc">
                                        {clo.description}
                                    </p>

                                    <div style={{ marginBottom: 8 }}>
                                        <button
                                            type="button"
                                            onClick={() => setExpandedRubricCloId(expandedRubricCloId === clo.id ? null : clo.id)}
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: 5,
                                                padding: '3px 9px',
                                                borderRadius: 6,
                                                border: '1px solid #cbd5e1',
                                                background: expandedRubricCloId === clo.id ? '#eff6ff' : '#f8fafc',
                                                color: expandedRubricCloId === clo.id ? '#1d4ed8' : '#475569',
                                                fontSize: 11.5,
                                                fontWeight: 650,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            <Sparkles size={11} />
                                            <span>{expandedRubricCloId === clo.id ? 'Ẩn tiêu chí Rubric (4 mức)' : 'Xem tiêu chí Rubric (4 mức)'}</span>
                                        </button>
                                        {expandedRubricCloId === clo.id && (
                                            <div
                                                style={{
                                                    marginTop: 8,
                                                    padding: '10px 12px',
                                                    borderRadius: 8,
                                                    background: '#f8fafc',
                                                    border: '1px solid #e2e8f0',
                                                    display: 'grid',
                                                    gap: 6,
                                                }}
                                            >
                                                {getNormalizedRubricLevels(clo.rubric_levels, clo).map((lvl) => (
                                                    <div
                                                        key={lvl.level}
                                                        style={{
                                                            display: 'flex',
                                                            flexDirection: 'column',
                                                            gap: 2,
                                                            fontSize: 12,
                                                            paddingBottom: lvl.level < 4 ? 6 : 0,
                                                            borderBottom: lvl.level < 4 ? '1px dashed #e2e8f0' : 'none',
                                                        }}
                                                    >
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                                            <strong style={{ color: lvl.color }}>{lvl.label}</strong>
                                                            <span style={{ fontWeight: 700, color: '#334155', fontSize: 11.5 }}>
                                                                {lvl.min_percent}% – {Math.round(lvl.max_percent)}%
                                                            </span>
                                                        </div>
                                                        <span style={{ color: '#475569' }}>{lvl.description}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <div className="clo-mobile-item-card__meta">
                                        <span className="clo-domain-tag">
                                            {domainInfo?.shortLabel || domainInfo?.label || 'Nhận thức'}
                                        </span>
                                        {bloomInfo ? (
                                            <span
                                                className="clo-bloom-tag"
                                                style={{ '--clo-bloom-color': bloomInfo.color }}
                                            >
                                                {clo.level_text || bloomInfo.label}
                                            </span>
                                        ) : (
                                            <span className="clo-bloom-tag clo-bloom-tag--default">
                                                {clo.level_text || 'Chưa gán'}
                                            </span>
                                        )}
                                        <span className="clo-threshold-badge">
                                            θ ≥ {clo.threshold !== null && clo.threshold !== undefined ? clo.threshold : (course.student_threshold || 50)}%
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}


            {/* CLO Modal */}
            {modalOpen && (
                <CloModal
                    course={course}
                    clo={editingClo}
                    onClose={() => setModalOpen(false)}
                    onSaved={() => {
                        setModalOpen(false);
                        onRefresh();
                    }}
                />
            )}

            <ConfirmModal
                isOpen={Boolean(deleteTargetClo)}
                title="Xác nhận xóa Chuẩn đầu ra"
                message={
                    deleteTargetClo && (
                        <div>
                            <p style={{ margin: 0, color: '#334155' }}>
                                Bạn có chắc chắn muốn xóa chuẩn đầu ra <strong style={{ color: '#4338ca' }}>[{deleteTargetClo.code}]</strong>?
                            </p>
                            <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: '#64748b' }}>
                                Nếu CLO đã được liên kết với đề thi hoặc câu hỏi, hệ thống sẽ tự động chuyển sang trạng thái <em>"Ngừng dùng"</em> để bảo đảm toàn vẹn dữ liệu điểm.
                            </p>
                        </div>
                    )
                }
                confirmText="Xóa CLO"
                cancelText="Hủy bỏ"
                variant="danger"
                loading={deletingClo}
                onConfirm={handleConfirmDeleteClo}
                onClose={() => setDeleteTargetClo(null)}
            />
        </div>
    );
}

function CloModal({ course, clo, onClose, onSaved }) {
    const isEdit = Boolean(clo?.id);
    const [submitting, setSubmitting] = useState(false);

    const [form, setForm] = useState({
        code: clo?.code || '',
        description: clo?.description || '',
        domain: clo?.domain || 'cognitive',
        bloom_level: clo?.bloom_level || 'understand',
        level_text: clo?.level_text || 'C2',
        is_core: clo?.is_core !== undefined ? Boolean(clo.is_core) : true,
        threshold: clo?.threshold !== null && clo?.threshold !== undefined ? clo.threshold : '',
        target: clo?.target !== null && clo?.target !== undefined ? clo.target : '',
        is_active: clo?.is_active !== undefined ? Boolean(clo.is_active) : true,
        rubric_levels: getNormalizedRubricLevels(clo?.rubric_levels, clo),
    });

    const handleRubricLevelChange = (index, field, value) => {
        setForm((prev) => {
            const nextLevels = prev.rubric_levels.map((lvl, idx) =>
                idx === index ? { ...lvl, [field]: value } : lvl
            );
            return { ...prev, rubric_levels: nextLevels };
        });
    };

    const handleResetDefaultRubric = () => {
        setForm((prev) => {
            const descriptions = buildContextualRubricDescriptions(prev.description, prev.bloom_level);
            return {
                ...prev,
                rubric_levels: DEFAULT_RUBRIC_LEVELS.map((item, idx) => ({
                    ...item,
                    description: descriptions[idx] || item.description,
                })),
            };
        });
        toast.info('Đã tạo tiêu chí Rubric 4 mức theo đúng nội dung và bậc Bloom của CLO.');
    };

    const handleBloomChange = (e) => {
        const val = e.target.value;
        const defaultCode = {
            remember: 'C1',
            understand: 'C2',
            apply: 'C3',
            analyze: 'C4',
            evaluate: 'C5',
            create: 'C6',
        }[val] || '';

        setForm((prev) => ({
            ...prev,
            bloom_level: val,
            level_text: prev.level_text && !prev.level_text.startsWith('C') ? prev.level_text : defaultCode,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.code.trim()) {
            toast.error('Vui lòng nhập mã CLO (VD: CLO1).');
            return;
        }
        if (!form.description.trim()) {
            toast.error('Vui lòng nhập mô tả chuẩn đầu ra.');
            return;
        }

        setSubmitting(true);
        try {
            const payload = {
                code: form.code.trim().toUpperCase(),
                description: form.description.trim(),
                domain: form.domain,
                bloom_level: form.bloom_level,
                level_text: form.level_text?.trim() || null,
                is_core: Boolean(form.is_core),
                threshold: form.threshold === '' ? null : Number(form.threshold),
                target: form.target === '' ? null : Number(form.target),
                is_active: Boolean(form.is_active),
                rubric_levels: (form.rubric_levels || []).map((lvl, idx) => ({
                    level: Number(lvl.level || idx + 1),
                    code: String(lvl.code || `L${idx + 1}`).trim(),
                    label: String(lvl.label || `Mức ${idx + 1}`).trim(),
                    min_percent: Number(lvl.min_percent ?? 0),
                    max_percent: Number(lvl.max_percent ?? 100),
                    description: String(lvl.description || '').trim(),
                })),
            };

            if (isEdit) {
                await api.updateClo(clo.id, payload);
                toast.success('Cập nhật CLO thành công!');
            } else {
                await api.createClo(course.id, payload);
                toast.success('Thêm CLO mới thành công!');
            }
            onSaved();
        } catch (err) {
            toast.error(err.message || 'Lỗi khi lưu CLO.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div
                className="qform-modal clo-modal-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="clo-modal-title"
            >
                <div className="qform-modal__head clo-modal-head">
                    <div className="clo-modal-head__info">
                        <div className="clo-modal-head__icon">
                            <Target size={18} />
                        </div>
                        <div>
                            <h2 id="clo-modal-title">
                                {isEdit ? 'Chỉnh sửa chuẩn đầu ra' : 'Thêm chuẩn đầu ra mới'}
                            </h2>
                            <p>Định nghĩa mục tiêu năng lực và thang đo Bloom cho học phần [{course.code}].</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={19} />
                    </button>
                </div>

                <form className="clo-form-wrapper" onSubmit={handleSubmit}>
                    <div className="qform-modal__body clo-modal__body clo-modal__body--compact">
                        {/* Hàng 1: 4 trường định danh & phân loại gọn trên 1 hàng */}
                        <div className="clo-form-grid-4-clo">
                            <div className="qform-field clo-field">
                                <label htmlFor="clo-code">Mã CLO <span style={{ color: '#ef4444' }}>*</span></label>
                                <input
                                    id="clo-code"
                                    type="text"
                                    placeholder="VD: CLO1"
                                    value={form.code}
                                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                                    required
                                    autoFocus
                                    className="clo-input-text uppercase"
                                />
                            </div>
                            <div className="qform-field clo-field">
                                <label htmlFor="clo-level-text">Ký hiệu mức</label>
                                <input
                                    id="clo-level-text"
                                    type="text"
                                    placeholder="VD: C2, C3..."
                                    value={form.level_text}
                                    onChange={(e) => setForm({ ...form, level_text: e.target.value })}
                                    className="clo-input-text"
                                />
                            </div>
                            <div className="qform-field clo-field">
                                <label htmlFor="clo-domain">Miền năng lực</label>
                                <select
                                    id="clo-domain"
                                    value={form.domain}
                                    onChange={(e) => setForm({ ...form, domain: e.target.value })}
                                    className="clo-select"
                                >
                                    {DOMAINS.map((d) => (
                                        <option key={d.value} value={d.value}>
                                            {d.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="qform-field clo-field">
                                <label htmlFor="clo-bloom">Thang đo Bloom</label>
                                <select
                                    id="clo-bloom"
                                    value={form.bloom_level}
                                    onChange={handleBloomChange}
                                    className="clo-select"
                                >
                                    {BLOOM_LEVELS.map((b) => (
                                        <option key={b.value} value={b.value}>
                                            {b.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Hàng 2: Mô tả chuẩn đầu ra */}
                        <div className="qform-field clo-field">
                            <label htmlFor="clo-desc">Mô tả chuẩn đầu ra <span style={{ color: '#ef4444' }}>*</span></label>
                            <textarea
                                id="clo-desc"
                                rows={2}
                                placeholder="VD: Hiểu và giải thích các khái niệm mô hình quan hệ, khóa chính, chuẩn hóa dữ liệu..."
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                                required
                                className="clo-textarea clo-textarea--compact"
                                maxLength={2000}
                            />
                        </div>

                        {/* Hàng 3: Ngưỡng đạt chuẩn 2 cột cân đối */}
                        <div className="clo-form-grid-2">
                            <div className="qform-field clo-field">
                                <label htmlFor="clo-threshold">Ngưỡng đạt SV θ (%)</label>
                                <div className="clo-input-suffix-wrapper">
                                    <input
                                        id="clo-threshold"
                                        type="number"
                                        min="0"
                                        max="100"
                                        step="0.1"
                                        placeholder={`Mặc định: ${course.student_threshold ?? 50}`}
                                        value={form.threshold}
                                        onChange={(e) => setForm({ ...form, threshold: e.target.value })}
                                        className="clo-input-text"
                                    />
                                    <span className="clo-input-suffix">%</span>
                                </div>
                                <span className="clo-micro-help">
                                    Điểm tối thiểu đạt CLO (Mặc định: {course.student_threshold ?? 50}%)
                                </span>
                            </div>

                            <div className="qform-field clo-field">
                                <label htmlFor="clo-target">Mục tiêu lớp τ (%)</label>
                                <div className="clo-input-suffix-wrapper">
                                    <input
                                        id="clo-target"
                                        type="number"
                                        min="0"
                                        max="100"
                                        step="0.1"
                                        placeholder={`Mặc định: ${course.class_target ?? 70}`}
                                        value={form.target}
                                        onChange={(e) => setForm({ ...form, target: e.target.value })}
                                        className="clo-input-text"
                                    />
                                    <span className="clo-input-suffix">%</span>
                                </div>
                                <span className="clo-micro-help">
                                    Tỷ lệ SV lớp cần đạt (Mặc định: {course.class_target ?? 70}%)
                                </span>
                            </div>
                        </div>

                        {/* Hàng 3.5: Khung cấu hình Rubric 4 mức đánh giá mức đạt CLO */}
                        <div
                            className="qform-field clo-field"
                            style={{
                                padding: '12px',
                                borderRadius: 10,
                                border: '1px solid #dbeafe',
                                background: '#f8fafc',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
                                <div>
                                    <label style={{ margin: 0, color: '#1e3a8a', fontWeight: 750, fontSize: 13 }}>
                                        Thang tiêu chí Rubric đánh giá mức đạt CLO (4 mức chuẩn OBE)
                                    </label>
                                    <span style={{ display: 'block', fontSize: 11.5, color: '#64748b' }}>
                                        Dùng để đối chiếu khi biên soạn/phản biện câu hỏi và tự động xếp loại năng lực sinh viên sau khi chấm bài.
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleResetDefaultRubric}
                                    style={{
                                        padding: '4px 10px',
                                        borderRadius: 6,
                                        border: '1px solid #bfdbfe',
                                        background: '#eff6ff',
                                        color: '#1d4ed8',
                                        fontSize: 11.5,
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    Gợi ý Rubric theo nội dung CLO
                                </button>
                            </div>

                            <div style={{ display: 'grid', gap: 8 }}>
                                {(form.rubric_levels || []).map((lvl, idx) => (
                                    <div
                                        key={lvl.level || idx}
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: '155px 72px 72px 1fr',
                                            gap: 8,
                                            alignItems: 'center',
                                            padding: '7px 9px',
                                            borderRadius: 8,
                                            background: '#ffffff',
                                            border: `1px solid ${lvl.border || '#e2e8f0'}`,
                                        }}
                                    >
                                        <input
                                            type="text"
                                            value={lvl.label}
                                            onChange={(e) => handleRubricLevelChange(idx, 'label', e.target.value)}
                                            className="clo-input-text"
                                            style={{ fontWeight: 700, color: lvl.color || '#0f172a', fontSize: 12, height: 32 }}
                                            placeholder={`Mức ${idx + 1}`}
                                            aria-label={`Tên mức Rubric ${idx + 1}`}
                                        />
                                        <div className="clo-input-suffix-wrapper">
                                            <input
                                                type="number"
                                                min="0"
                                                max="100"
                                                step="1"
                                                value={lvl.min_percent}
                                                onChange={(e) => handleRubricLevelChange(idx, 'min_percent', e.target.value)}
                                                className="clo-input-text"
                                                style={{ fontSize: 12, height: 32, paddingRight: 18 }}
                                                title="Từ %"
                                                aria-label={`Ngưỡng dưới mức ${idx + 1}`}
                                            />
                                            <span className="clo-input-suffix" style={{ fontSize: 10.5 }}>%</span>
                                        </div>
                                        <div className="clo-input-suffix-wrapper">
                                            <input
                                                type="number"
                                                min="0"
                                                max="100"
                                                step="1"
                                                value={Math.round(lvl.max_percent)}
                                                onChange={(e) => handleRubricLevelChange(idx, 'max_percent', e.target.value)}
                                                className="clo-input-text"
                                                style={{ fontSize: 12, height: 32, paddingRight: 18 }}
                                                title="Đến %"
                                                aria-label={`Ngưỡng trên mức ${idx + 1}`}
                                            />
                                            <span className="clo-input-suffix" style={{ fontSize: 10.5 }}>%</span>
                                        </div>
                                        <input
                                            type="text"
                                            value={lvl.description}
                                            onChange={(e) => handleRubricLevelChange(idx, 'description', e.target.value)}
                                            className="clo-input-text"
                                            style={{ fontSize: 12, height: 32 }}
                                            placeholder="Mô tả tiêu chí đạt được của sinh viên ở mức này..."
                                            aria-label={`Mô tả mức Rubric ${idx + 1}`}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Hàng 4: Tuỳ chọn trạng thái & CLO cốt lõi trên cùng 1 hàng */}
                        <div className={`clo-checkbox-grid ${isEdit ? 'clo-checkbox-grid--2col' : ''}`}>
                            <label className="clo-checkbox-item">
                                <input
                                    type="checkbox"
                                    checked={form.is_core}
                                    onChange={(e) => setForm({ ...form, is_core: e.target.checked })}
                                />
                                <div>
                                    <strong>Chuẩn đầu ra cốt lõi (Core CLO)</strong>
                                    <p>Bắt buộc đạt chuẩn này để hoàn thành học phần.</p>
                                </div>
                            </label>

                            {isEdit && (
                                <label className="clo-checkbox-item">
                                    <input
                                        type="checkbox"
                                        checked={form.is_active}
                                        onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                                    />
                                    <div>
                                        <strong>Đang áp dụng trong học kỳ</strong>
                                        <p>Bỏ chọn để tạm ngưng gắn CLO vào đề thi mới.</p>
                                    </div>
                                </label>
                            )}
                        </div>
                    </div>

                    <div className="qform-actions clo-modal-footer">
                        <button
                            type="button"
                            className="qform-btn qform-btn--cancel"
                            onClick={onClose}
                            disabled={submitting}
                        >
                            Hủy
                        </button>
                        <button
                            type="submit"
                            className="qform-btn qform-btn--save"
                            disabled={submitting || !form.code.trim() || !form.description.trim()}
                        >
                            {submitting ? (
                                <>
                                    <Loader2 size={16} className="teacher-spin" />
                                    <span>Đang lưu...</span>
                                </>
                            ) : (
                                <>
                                    <Check size={16} />
                                    <span>{isEdit ? 'Lưu thay đổi' : 'Thêm CLO'}</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
