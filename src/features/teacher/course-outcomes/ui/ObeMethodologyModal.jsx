import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    BookOpen,
    Calculator,
    CheckCircle2,
    RotateCcw,
    Sparkles,
    X,
    AlertCircle,
} from 'lucide-react';
import MathRenderer from '@/shared/ui/MathRenderer';

const DEFAULT_SIM_COMPONENTS = [
    {
        id: 'cmp-1',
        name: 'Đánh giá thường xuyên (Chuyên cần)',
        syllabusWeight: 10,
        examTotalPoints: 10,
        cloMaxPoints: 5,
        studentEarnedPoints: 4,
        evaluated: true,
    },
    {
        id: 'cmp-2',
        name: 'Kiểm tra Giữa kỳ',
        syllabusWeight: 30,
        examTotalPoints: 10,
        cloMaxPoints: 4,
        studentEarnedPoints: 3,
        evaluated: true,
    },
    {
        id: 'cmp-3',
        name: 'Thi kết thúc học phần (Cuối kỳ)',
        syllabusWeight: 60,
        examTotalPoints: 10,
        cloMaxPoints: 6,
        studentEarnedPoints: 4.5,
        evaluated: true,
    },
];

const SYMBOL_REFERENCE = [
    { symbol: '$p_i$', meaning: 'Điểm tối đa của câu hỏi thứ $i$ trong đề thi' },
    { symbol: '$\\gamma_{i,c}$', meaning: 'Tỷ trọng đóng góp của câu hỏi $i$ cho chuẩn đầu ra $c$ ($0 < \\gamma_{i,c} \\le 1$)' },
    { symbol: '$M_{c,k}$', meaning: 'Tổng điểm tối đa của các câu hỏi đo lường CLO $c$ trong thành phần $k$' },
    { symbol: '$E_{s,c,k}$', meaning: 'Tổng điểm sinh viên $s$ trả lời đúng thuộc CLO $c$ trong thành phần $k$' },
    { symbol: '$A_{s,c,k}$', meaning: 'Tỷ lệ phần trăm mức đạt CLO $c$ của sinh viên $s$ tại thành phần $k$ (%)' },
    { symbol: '$W_k$', meaning: 'Trọng số đề cương của thành phần đánh giá $k$ ($\\sum_k W_k = 100\\%$)' },
    { symbol: '$T_k$', meaning: 'Tổng điểm tối đa toàn bộ đề thi của thành phần đánh giá $k$' },
    { symbol: '$w_{c,k}$', meaning: 'Trọng số hiệu dụng của thành phần $k$ đóng góp vào CLO $c$ (%)' },
    { symbol: '$A_{s,c}$', meaning: 'Mức đạt chuẩn đầu ra $c$ tổng hợp toàn học phần của sinh viên $s$ (%)' },
    { symbol: '$\\theta_c$', meaning: 'Ngưỡng công nhận đạt chuẩn cá nhân đối với CLO $c$ (mặc định $50\\%$)' },
    { symbol: '$R_c$', meaning: 'Tỷ lệ sinh viên trong lớp/khóa đạt chuẩn đầu ra $c$ (%)' },
    { symbol: '$\\tau_c$', meaning: 'Chỉ tiêu kiểm định cấp lớp/học phần đối với CLO $c$ (mặc định $70\\%$)' },
];

export default function ObeMethodologyModal({
    open,
    onClose,
    course = null,
    attainmentData = null,
    initialTab = 'formula',
}) {
    const [activeTab, setActiveTab] = useState(initialTab);
    const [simComponents, setSimComponents] = useState(DEFAULT_SIM_COMPONENTS);
    const [simThreshold, setSimThreshold] = useState(() => Number(course?.student_threshold ?? 50));
    const [simTarget, setSimTarget] = useState(() => Number(course?.class_target ?? 70));
    const [simClassSample, setSimClassSample] = useState({ passedCount: 28, totalStudents: 35 });

    // Danh sách trường hợp thực tế từ học phần (nếu đã có SV làm bài)
    const realStudentPresets = useMemo(() => {
        if (!attainmentData?.students?.length || !attainmentData?.clos?.length) return [];
        const list = [];
        for (const student of attainmentData.students.slice(0, 8)) {
            for (const clo of attainmentData.clos) {
                const sClo = student.clos?.[clo.code];
                if (sClo?.assessed && Array.isArray(sClo.components) && sClo.components.length > 0) {
                    const totalRealMax = sClo.components.reduce(
                        (sum, cmp) => sum + (Number(cmp.maxPoints) > 0 ? Number(cmp.maxPoints) : 0),
                        0
                    );
                    list.push({
                        key: `${student.userId}-${clo.code}`,
                        label: `${student.name || student.fullName} — ${clo.code} (${sClo.percent}%)`,
                        threshold: Number(clo.threshold ?? course?.student_threshold ?? 50),
                        target: Number(clo.target ?? course?.class_target ?? 70),
                        passedCount: Number(clo.passCount ?? 1),
                        totalStudents: Number(clo.totalStudents ?? 1),
                        components: sClo.components.map((cmp, idx) => {
                            const maxPts = Number(cmp.maxPoints || 0) > 0 ? Number(cmp.maxPoints) : 10;
                            const hasExplicitWeight = Number(cmp.componentWeight || 0) > 0;
                            const derivedWeight = totalRealMax > 0
                                ? Math.round((maxPts / totalRealMax) * 1000) / 10
                                : Math.round((100 / Math.max(1, sClo.components.length)) * 10) / 10;
                            return {
                                id: `real-${idx}`,
                                name: cmp.quizTitle || cmp.componentName || `Bài thi ${idx + 1}`,
                                syllabusWeight: hasExplicitWeight ? Number(cmp.componentWeight) : derivedWeight,
                                examTotalPoints: maxPts,
                                cloMaxPoints: maxPts,
                                studentEarnedPoints: Number(cmp.earnedPoints || 0),
                                effectiveWeightOverride: Number(cmp.effectiveWeight || 0) > 0
                                    ? Number(cmp.effectiveWeight)
                                    : maxPts,
                                evaluated: Boolean(cmp.evaluated),
                            };
                        }),
                    });
                }
            }
        }
        return list;
    }, [attainmentData, course]);

    const handleApplyPreset = (presetKey) => {
        if (presetKey === 'default') {
            setSimComponents(DEFAULT_SIM_COMPONENTS);
            setSimThreshold(Number(course?.student_threshold ?? 50));
            setSimTarget(Number(course?.class_target ?? 70));
            setSimClassSample({ passedCount: 28, totalStudents: 35 });
            return;
        }
        const found = realStudentPresets.find((item) => item.key === presetKey);
        if (!found) return;
        setSimComponents(found.components);
        setSimThreshold(found.threshold);
        setSimTarget(found.target);
        setSimClassSample({
            passedCount: found.passedCount,
            totalStudents: Math.max(1, found.totalStudents),
        });
    };

    const handleComponentChange = (id, field, rawValue) => {
        setSimComponents((prev) =>
            prev.map((cmp) => {
                if (cmp.id !== id) return cmp;
                if (field === 'evaluated') {
                    return { ...cmp, evaluated: Boolean(rawValue) };
                }
                const num = Math.max(0, Number(rawValue) || 0);
                const updated = { ...cmp, [field]: num, effectiveWeightOverride: undefined };
                if (field === 'cloMaxPoints' && updated.cloMaxPoints > updated.examTotalPoints) {
                    updated.examTotalPoints = updated.cloMaxPoints;
                }
                if (field === 'studentEarnedPoints' && updated.studentEarnedPoints > updated.cloMaxPoints) {
                    updated.studentEarnedPoints = updated.cloMaxPoints;
                }
                return updated;
            })
        );
    };

    // Tính toán trực tiếp theo đúng 4 bước của attainment.service.js
    const simResult = useMemo(() => {
        const rows = simComponents.map((cmp) => {
            const Wk = Number(cmp.syllabusWeight) || 0;
            const Tk = Math.max(0.0001, Number(cmp.examTotalPoints) || 10);
            const Mck = Math.max(0, Number(cmp.cloMaxPoints) || 0);
            const Esck = Math.min(Mck, Math.max(0, Number(cmp.studentEarnedPoints) || 0));

            const Asck = Mck > 0 ? Math.round((Esck / Mck) * 1000) / 10 : 0;
            const computedWck = Mck > 0 ? Math.round(Wk * (Mck / Tk) * 100) / 100 : 0;
            const wck = cmp.effectiveWeightOverride !== undefined ? cmp.effectiveWeightOverride : computedWck;

            return {
                ...cmp,
                Wk,
                Tk,
                Mck,
                Esck,
                Asck,
                wck,
            };
        });

        const activeRows = rows.filter((r) => r.evaluated && r.wck > 0);
        const sumWeights = activeRows.reduce((acc, r) => acc + r.wck, 0);
        const weightedSum = activeRows.reduce((acc, r) => acc + r.wck * r.Asck, 0);
        const Asc = sumWeights > 0 ? Math.round((weightedSum / sumWeights) * 10) / 10 : 0;
        const isStudentPassed = Asc >= simThreshold;

        const totalN = Math.max(1, Number(simClassSample.totalStudents) || 1);
        const passN = Math.min(totalN, Math.max(0, Number(simClassSample.passedCount) || 0));
        const Rc = Math.round((passN / totalN) * 1000) / 10;
        const isClassMet = Rc >= simTarget;

        // Xây dựng chuỗi công thức KaTeX thay số trực tiếp
        const numeratorLatex = activeRows.length > 0
            ? activeRows.map((r) => `${r.wck} \\times ${r.Asck}\\%`).join(' + ')
            : '0';
        const denominatorLatex = activeRows.length > 0
            ? activeRows.map((r) => `${r.wck}`).join(' + ')
            : '1';

        const liveFormulaLatex = `$$A_{s,c} = \\frac{${numeratorLatex}}{${denominatorLatex}} = \\mathbf{${Asc}\\%} ${isStudentPassed ? '\\ge' : '<'} \\theta_c (${simThreshold}\\%)$$`;
        const liveClassLatex = `$$R_c = \\frac{${passN}}{${totalN}} \\times 100\\% = \\mathbf{${Rc}\\%} ${isClassMet ? '\\ge' : '<'} \\tau_c (${simTarget}\\%)$$`;

        return {
            rows,
            activeRows,
            sumWeights: Math.round(sumWeights * 100) / 100,
            Asc,
            isStudentPassed,
            Rc,
            isClassMet,
            liveFormulaLatex,
            liveClassLatex,
        };
    }, [simComponents, simThreshold, simTarget, simClassSample]);

    if (!open) return null;

    const modalNode = (
        <div
            className="teacher-modal-overlay clo-modal-overlay-attainment"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="obe-methodology-modal-title"
        >
            <div
                className="teacher-modal-card obe-method-modal"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="obe-method-modal__header">
                    <div>
                        <div className="obe-method-modal__eyebrow">
                            <span>CHUẨN KIỂM ĐỊNH ĐÀO TẠO OBE (AUN-QA / MOET)</span>
                            {course?.code && (
                                <span className="obe-method-modal__course-pill">
                                    {course.code} — {course.name}
                                </span>
                            )}
                        </div>
                        <h3 id="obe-methodology-modal-title" className="obe-method-modal__title">
                            Phương pháp &amp; Công thức Đo lường Chuẩn đầu ra (CLO)
                        </h3>
                    </div>
                    <button
                        type="button"
                        className="obe-method-modal__close"
                        onClick={onClose}
                        aria-label="Đóng cửa sổ công thức OBE"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Underline Tab Bar */}
                <div className="obe-method-modal__tabs">
                    <button
                        type="button"
                        className={`obe-method-tab ${activeTab === 'formula' ? 'is-active' : ''}`}
                        onClick={() => setActiveTab('formula')}
                    >
                        <BookOpen size={14} />
                        <span>Quy trình 4 bước &amp; Công thức toán học</span>
                    </button>
                    <button
                        type="button"
                        className={`obe-method-tab ${activeTab === 'simulator' ? 'is-active' : ''}`}
                        onClick={() => setActiveTab('simulator')}
                    >
                        <Calculator size={14} />
                        <span>Mô phỏng &amp; Kiểm chứng số liệu trực tiếp</span>
                    </button>
                </div>

                {/* Body */}
                <div className="obe-method-modal__body">
                    {activeTab === 'formula' ? (
                        <div className="obe-method-sheet">
                            {/* 4-Step Pipeline Sheet */}
                            <div className="obe-method-pipeline">
                                {/* Bước 1 */}
                                <section className="obe-method-step">
                                    <div className="obe-method-step__index">
                                        <span className="obe-method-step__num">BƯỚC 01</span>
                                        <strong className="obe-method-step__name">Mức đạt CLO theo từng Đề thi / Thành phần</strong>
                                    </div>
                                    <div className="obe-method-step__content">
                                        <p className="obe-method-step__desc">
                                            Trong mỗi thành phần đánh giá <MathRenderer text="$k$" /> (Chuyên cần, Giữa kỳ, Cuối kỳ...), hệ thống xác định tập câu hỏi <MathRenderer text="$Q_k$" /> có gắn với chuẩn đầu ra <MathRenderer text="$c$" />. Gọi <MathRenderer text="$p_i$" /> là điểm tối đa của câu hỏi <MathRenderer text="$i$" />, <MathRenderer text="$\gamma_{i,c} \in (0, 1]$" /> là tỷ trọng đóng góp cho CLO <MathRenderer text="$c$" />, và <MathRenderer text="$\delta_{s,i} \in \{0, 1\}$" /> là biến chỉ thị sinh viên <MathRenderer text="$s$" /> trả lời đúng câu <MathRenderer text="$i$" />:
                                        </p>
                                        <div className="obe-method-formula-box">
                                            <MathRenderer
                                                text="$$M_{c,k} = \sum_{i \in Q_k} p_i \cdot \gamma_{i,c}, \qquad E_{s,c,k} = \sum_{i \in Q_k} \delta_{s,i} \cdot p_i \cdot \gamma_{i,c}$$"
                                            />
                                            <MathRenderer
                                                text="$$A_{s,c,k} = \frac{E_{s,c,k}}{M_{c,k}} \times 100\%$$"
                                            />
                                        </div>
                                    </div>
                                </section>

                                {/* Bước 2 */}
                                <section className="obe-method-step">
                                    <div className="obe-method-step__index">
                                        <span className="obe-method-step__num">BƯỚC 02</span>
                                        <strong className="obe-method-step__name">Trọng số hiệu dụng của Thành phần đối với CLO</strong>
                                    </div>
                                    <div className="obe-method-step__content">
                                        <p className="obe-method-step__desc">
                                            Trong mô hình tổng hợp trực tiếp theo từng bài thi hiện hành của hệ thống, trọng số hiệu dụng của bài thi <MathRenderer text="$k$" /> cho chuẩn đầu ra <MathRenderer text="$c$" /> được tính trực tiếp theo tổng điểm câu hỏi đo lường CLO đó (<MathRenderer text="$w_{c,k} = M_{c,k}$" />), giúp <MathRenderer text="$A_{s,c} = \frac{\sum_k E_{s,c,k}}{\sum_k M_{c,k}} \times 100\%$" />. Khi học phần có khai báo thêm trọng số đề cương thành phần <MathRenderer text="$W_k$" /> (<MathRenderer text="$\sum_k W_k = 100\%$" />) với tổng điểm đề <MathRenderer text="$T_k = \sum_{i \in Q_k} p_i$" />, hệ thống chuẩn hóa tổng quát theo công thức:
                                        </p>
                                        <div className="obe-method-formula-box">
                                            <MathRenderer
                                                text="$$w_{c,k} = \begin{cases} M_{c,k} & \text{(tổng hợp trực tiếp theo bài thi)} \\ W_k \times \dfrac{M_{c,k}}{T_k} & \text{(khi có trọng số thành phần } W_k\text{)} \end{cases}$$"
                                            />
                                        </div>
                                        <p className="obe-method-step__note">
                                            * Trường hợp học phần dùng trọng số đề cương có khai báo tỷ lệ ma trận <MathRenderer text="$\alpha_{c,k}\%$" /> nhưng chưa gắn câu hỏi trắc nghiệm, hệ thống nội suy <MathRenderer text="$w_{c,k} = \frac{W_k \cdot \alpha_{c,k}}{100}$" />.
                                        </p>
                                    </div>
                                </section>

                                {/* Bước 3 */}
                                <section className="obe-method-step">
                                    <div className="obe-method-step__index">
                                        <span className="obe-method-step__num">BƯỚC 03</span>
                                        <strong className="obe-method-step__name">Mức đạt CLO tổng hợp của từng Sinh viên</strong>
                                    </div>
                                    <div className="obe-method-step__content">
                                        <p className="obe-method-step__desc">
                                            Mức đạt tổng hợp <MathRenderer text="$A_{s,c}$" /> của sinh viên <MathRenderer text="$s$" /> trên chuẩn đầu ra <MathRenderer text="$c$" /> được tính bằng trung bình cộng có trọng số qua tất cả các thành phần <MathRenderer text="$k \in \mathcal{K}_{s,c}$" /> mà sinh viên đã dự thi. Sinh viên được công nhận <strong>Đạt chuẩn cá nhân</strong> khi đạt từ ngưỡng <MathRenderer text="$\theta_c$" /> (mặc định <MathRenderer text="$\theta_c = 50\%$" />) trở lên:
                                        </p>
                                        <div className="obe-method-formula-box">
                                            <MathRenderer
                                                text="$$A_{s,c} = \frac{\sum_{k \in \mathcal{K}_{s,c}} w_{c,k} \cdot A_{s,c,k}}{\sum_{k \in \mathcal{K}_{s,c}} w_{c,k}} \ge \theta_c$$"
                                            />
                                        </div>
                                    </div>
                                </section>

                                {/* Bước 4 */}
                                <section className="obe-method-step">
                                    <div className="obe-method-step__index">
                                        <span className="obe-method-step__num">BƯỚC 04</span>
                                        <strong className="obe-method-step__name">Tỷ lệ đạt CLO cấp Lớp / Học phần &amp; Kết luận Kiểm định</strong>
                                    </div>
                                    <div className="obe-method-step__content">
                                        <p className="obe-method-step__desc">
                                            Trên tập <MathRenderer text="$N_c$" /> sinh viên có dữ liệu đánh giá chuẩn đầu ra <MathRenderer text="$c$" />, hệ thống thống kê tỷ lệ sinh viên đạt chuẩn <MathRenderer text="$R_c$" /> và đối chiếu với chỉ tiêu mục tiêu lớp học phần <MathRenderer text="$\tau_c$" /> (mặc định <MathRenderer text="$\tau_c = 70\%$" />):
                                        </p>
                                        <div className="obe-method-formula-box">
                                            <MathRenderer
                                                text="$$R_c = \frac{\sum_{s=1}^{N_c} \mathbb{I}(A_{s,c} \ge \theta_c)}{N_c} \times 100\% \ge \tau_c$$"
                                            />
                                        </div>
                                    </div>
                                </section>
                            </div>

                            {/* Bảng tra cứu ký hiệu toán học */}
                            <div className="obe-method-legend">
                                <div className="obe-method-legend__head">
                                    <strong>Bảng giải trình ký hiệu toán học trong báo cáo OBE</strong>
                                    <span>Đồng bộ với thuật toán máy chủ &amp; báo cáo xuất Excel (.xlsx)</span>
                                </div>
                                <div className="obe-method-legend__grid">
                                    {SYMBOL_REFERENCE.map((item) => (
                                        <div key={item.symbol} className="obe-method-legend__row">
                                            <span className="obe-method-legend__sym">
                                                <MathRenderer text={item.symbol} />
                                            </span>
                                            <span className="obe-method-legend__text">
                                                <MathRenderer text={item.meaning} />
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* Tab 2: Interactive Simulator */
                        <div className="obe-sim-workbench">
                            {/* Toolbar chọn bộ số liệu */}
                            <div className="obe-sim-toolbar">
                                <div className="obe-sim-toolbar__left">
                                    <Sparkles size={15} className="obe-sim-toolbar__icon" />
                                    <span>
                                        Thay đổi các thông số bên dưới để kiểm chứng trực tiếp công thức nội suy trọng số <MathRenderer text="$w_{c,k}$" /> và điểm đạt <MathRenderer text="$A_{s,c}$" />.
                                    </span>
                                </div>
                                <div className="obe-sim-toolbar__right">
                                    {realStudentPresets.length > 0 && (
                                        <select
                                            className="obe-sim-preset-select"
                                            defaultValue="default"
                                            onChange={(e) => handleApplyPreset(e.target.value)}
                                            aria-label="Chọn dữ liệu sinh viên thực tế để kiểm chứng"
                                        >
                                            <option value="default">Bộ số liệu mẫu 3 thành phần</option>
                                            {realStudentPresets.map((p) => (
                                                <option key={p.key} value={p.key}>
                                                    Nạp dữ liệu thật: {p.label}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                    <button
                                        type="button"
                                        className="clo-btn-compact-secondary"
                                        onClick={() => handleApplyPreset('default')}
                                    >
                                        <RotateCcw size={13} /> Đặt lại mẫu
                                    </button>
                                </div>
                            </div>

                            {/* Bảng nhập thông số thành phần */}
                            <div className="obe-sim-table-wrap">
                                <table className="obe-sim-table">
                                    <thead>
                                        <tr>
                                            <th>
                                                Thành phần đánh giá (<MathRenderer text="$k$" />)
                                            </th>
                                            <th style={{ textAlign: 'center' }}>Tham gia</th>
                                            <th style={{ textAlign: 'center' }}>
                                                Trọng số <MathRenderer text="$W_k$" /> (%)
                                            </th>
                                            <th style={{ textAlign: 'center' }}>
                                                Tổng điểm đề <MathRenderer text="$T_k$" />
                                            </th>
                                            <th style={{ textAlign: 'center' }}>
                                                Điểm tối đa CLO <MathRenderer text="$M_{c,k}$" />
                                            </th>
                                            <th style={{ textAlign: 'center' }}>
                                                Điểm SV đạt <MathRenderer text="$E_{s,c,k}$" />
                                            </th>
                                            <th style={{ textAlign: 'center' }}>
                                                Trọng số <MathRenderer text="$w_{c,k}$" />
                                            </th>
                                            <th style={{ textAlign: 'center' }}>
                                                Mức đạt <MathRenderer text="$A_{s,c,k}$" />
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {simResult.rows.map((row) => (
                                            <tr key={row.id} className={!row.evaluated ? 'is-muted' : ''}>
                                                <td className="obe-sim-table__name">{row.name}</td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={row.evaluated}
                                                        onChange={(e) => handleComponentChange(row.id, 'evaluated', e.target.checked)}
                                                    />
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max="100"
                                                        step="5"
                                                        value={row.syllabusWeight}
                                                        onChange={(e) => handleComponentChange(row.id, 'syllabusWeight', e.target.value)}
                                                        className="obe-sim-input"
                                                    />
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        max="100"
                                                        step="0.5"
                                                        value={row.examTotalPoints}
                                                        onChange={(e) => handleComponentChange(row.id, 'examTotalPoints', e.target.value)}
                                                        className="obe-sim-input"
                                                    />
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max={row.examTotalPoints}
                                                        step="0.5"
                                                        value={row.cloMaxPoints}
                                                        onChange={(e) => handleComponentChange(row.id, 'cloMaxPoints', e.target.value)}
                                                        className="obe-sim-input"
                                                    />
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max={row.cloMaxPoints}
                                                        step="0.25"
                                                        value={row.studentEarnedPoints}
                                                        disabled={!row.evaluated}
                                                        onChange={(e) => handleComponentChange(row.id, 'studentEarnedPoints', e.target.value)}
                                                        className="obe-sim-input"
                                                    />
                                                </td>
                                                <td style={{ textAlign: 'center', fontWeight: 700, color: '#334155' }}>
                                                    {row.wck}%
                                                </td>
                                                <td style={{ textAlign: 'center', fontWeight: 700, color: row.evaluated ? (row.Asck >= simThreshold ? '#059669' : '#dc2626') : '#94a3b8' }}>
                                                    {row.evaluated ? `${row.Asck}%` : '—'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Dải cấu hình Ngưỡng cá nhân & Chỉ tiêu lớp */}
                            <div className="obe-sim-thresholds">
                                <div className="obe-sim-threshold-group">
                                    <label>
                                        Ngưỡng đạt cá nhân (<MathRenderer text="$\theta_c$" /> %):
                                    </label>
                                    <input
                                        type="number"
                                        min="10"
                                        max="100"
                                        value={simThreshold}
                                        onChange={(e) => setSimThreshold(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                                        className="obe-sim-input"
                                    />
                                </div>
                                <div className="obe-sim-threshold-group">
                                    <label>
                                        Số SV đạt chuẩn / Sĩ số lớp (<MathRenderer text="$N_c$" />):
                                    </label>
                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                        <input
                                            type="number"
                                            min="0"
                                            max={simClassSample.totalStudents}
                                            value={simClassSample.passedCount}
                                            onChange={(e) =>
                                                setSimClassSample((prev) => ({
                                                    ...prev,
                                                    passedCount: Math.max(0, Number(e.target.value) || 0),
                                                }))
                                            }
                                            className="obe-sim-input"
                                        />
                                        <span>/</span>
                                        <input
                                            type="number"
                                            min="1"
                                            max="500"
                                            value={simClassSample.totalStudents}
                                            onChange={(e) =>
                                                setSimClassSample((prev) => ({
                                                    ...prev,
                                                    totalStudents: Math.max(1, Number(e.target.value) || 1),
                                                }))
                                            }
                                            className="obe-sim-input"
                                        />
                                    </div>
                                </div>
                                <div className="obe-sim-threshold-group">
                                    <label>
                                        Chỉ tiêu lớp (<MathRenderer text="$\tau_c$" /> %):
                                    </label>
                                    <input
                                        type="number"
                                        min="10"
                                        max="100"
                                        value={simTarget}
                                        onChange={(e) => setSimTarget(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                                        className="obe-sim-input"
                                    />
                                </div>
                            </div>

                            {/* Kết quả thay số trực tiếp bằng KaTeX */}
                            <div className="obe-sim-live-proof">
                                <div className="obe-sim-proof-block">
                                    <div className="obe-sim-proof-block__head">
                                        <span>1. TÍNH MỨC ĐẠT CLO TỔNG HỢP CỦA SINH VIÊN (<MathRenderer text="$A_{s,c}$" />)</span>
                                        <span className={`obe-sim-verdict ${simResult.isStudentPassed ? 'is-pass' : 'is-fail'}`}>
                                            {simResult.isStudentPassed ? (
                                                <>
                                                    <CheckCircle2 size={13} /> Đạt chuẩn cá nhân ({simResult.Asc}%)
                                                </>
                                            ) : (
                                                <>
                                                    <AlertCircle size={13} /> Chưa đạt chuẩn ({simResult.Asc}%)
                                                </>
                                            )}
                                        </span>
                                    </div>
                                    <div className="obe-sim-proof-block__math">
                                        <MathRenderer text={simResult.liveFormulaLatex} />
                                    </div>
                                </div>

                                <div className="obe-sim-proof-block">
                                    <div className="obe-sim-proof-block__head">
                                        <span>2. KIỂM ĐỊNH TỶ LỆ ĐẠT CẤP LỚP / HỌC PHẦN (<MathRenderer text="$R_c$" />)</span>
                                        <span className={`obe-sim-verdict ${simResult.isClassMet ? 'is-pass' : 'is-fail'}`}>
                                            {simResult.isClassMet ? (
                                                <>
                                                    <CheckCircle2 size={13} /> Đạt chỉ tiêu kiểm định ({simResult.Rc}%)
                                                </>
                                            ) : (
                                                <>
                                                    <AlertCircle size={13} /> Chưa đạt chỉ tiêu ({simResult.Rc}%)
                                                </>
                                            )}
                                        </span>
                                    </div>
                                    <div className="obe-sim-proof-block__math">
                                        <MathRenderer text={simResult.liveClassLatex} />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="obe-method-modal__footer">
                    <span className="obe-method-modal__footer-note">
                        Mọi phép tính trên hệ thống và file xuất báo cáo kiểm định Excel đều tuân thủ chính xác quy trình 4 bước này.
                    </span>
                    <button
                        type="button"
                        className="clo-btn-compact-primary"
                        onClick={onClose}
                    >
                        Đã hiểu &amp; Đóng
                    </button>
                </div>
            </div>
        </div>
    );

    return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}

