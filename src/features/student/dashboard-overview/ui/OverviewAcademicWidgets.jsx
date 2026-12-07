import { useEffect, useMemo, useState } from 'react';
import { BookOpen, TrendingUp } from 'lucide-react';
import {
    getCachedStudentGradebookData,
    getStudentGradebook,
} from '@/features/student/gradebook/api/gradebookApi';

function getSemesterKey(course) {
    return course?.semesterCode || course?.semesterName || 'HK1 - 2026-2027';
}

function getSemesterDisplay(course) {
    return course?.semesterName || course?.semesterCode || 'HK1 - 2026-2027';
}

function buildSmoothSvgPath(points) {
    if (!points.length) return '';
    if (points.length === 1) {
        return `M ${points[0].x} ${points[0].y}`;
    }
    let path = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i += 1) {
        const current = points[i];
        const next = points[i + 1];
        const controlX1 = current.x + (next.x - current.x) / 2;
        const controlY1 = current.y;
        const controlX2 = current.x + (next.x - current.x) / 2;
        const controlY2 = next.y;
        path += ` C ${controlX1} ${controlY1}, ${controlX2} ${controlY2}, ${next.x} ${next.y}`;
    }
    return path;
}

export default function OverviewAcademicWidgets({ initialCourses = null, onNavigate }) {
    const cachedCourses = getCachedStudentGradebookData()?.courses;
    const [courses, setCourses] = useState(() => (
        Array.isArray(initialCourses)
            ? initialCourses
            : Array.isArray(cachedCourses)
                ? cachedCourses
                : []
    ));
    const [loading, setLoading] = useState(() => !Array.isArray(initialCourses) && !Array.isArray(cachedCourses));
    const [chartSemester, setChartSemester] = useState('ALL');
    const [classSemester, setClassSemester] = useState('ALL');
    const [hoveredBarIndex, setHoveredBarIndex] = useState(null);
    const [animSeed, setAnimSeed] = useState(0);

    useEffect(() => {
        if (Array.isArray(initialCourses)) {
            setCourses(initialCourses);
            setLoading(false);
            return undefined;
        }
        let ignore = false;
        if (!Array.isArray(getCachedStudentGradebookData()?.courses)) {
            setLoading(true);
        }
        getStudentGradebook()
            .then((res) => {
                if (ignore) return;
                const loadedCourses = res?.data?.courses || [];
                setCourses((prev) => {
                    if (prev.length !== loadedCourses.length) {
                        setAnimSeed((s) => s + 1);
                    }
                    return loadedCourses;
                });
            })
            .catch(() => {
                if (!ignore && !Array.isArray(getCachedStudentGradebookData()?.courses)) {
                    setCourses([]);
                }
            })
            .finally(() => {
                if (!ignore) setLoading(false);
            });
        return () => {
            ignore = true;
        };
    }, [initialCourses]);

    const semesterOptions = useMemo(() => {
        const map = new Map();
        courses.forEach((course) => {
            if (course?.semesterIsActive === false) return;
            const key = getSemesterKey(course);
            if (!map.has(key)) {
                map.set(key, getSemesterDisplay(course));
            }
        });
        return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
    }, [courses]);

    useEffect(() => {
        if (semesterOptions.length > 0) {
            if (chartSemester === 'ALL') {
                setChartSemester(semesterOptions[0].value);
            }
            if (classSemester === 'ALL') {
                setClassSemester(semesterOptions[0].value);
            }
        }
    }, [chartSemester, classSemester, semesterOptions]);

    const chartCourses = useMemo(() => {
        if (!chartSemester || chartSemester === 'ALL') return courses;
        return courses.filter((c) => getSemesterKey(c) === chartSemester);
    }, [chartSemester, courses]);

    const classCourses = useMemo(() => {
        if (!classSemester || classSemester === 'ALL') return courses;
        return courses.filter((c) => getSemesterKey(c) === classSemester);
    }, [classSemester, courses]);

    const chartGeometry = useMemo(() => {
        const items = chartCourses.slice(0, 6);
        const svgWidth = 520;
        const svgHeight = 200;
        const padLeft = 36;
        const padRight = 36;
        const padTop = 26;
        const padBottom = 24;
        const plotWidth = svgWidth - padLeft - padRight;
        const plotHeight = svgHeight - padTop - padBottom;

        const count = Math.max(items.length, 1);
        const slotWidth = plotWidth / count;
        const barWidth = Math.min(48, Math.max(26, slotWidth * 0.44));

        const bars = items.map((course, idx) => {
            const studentScore = course.finalScore10 !== null && course.finalScore10 !== undefined
                ? Math.max(0, Math.min(10, Number(course.finalScore10)))
                : null;
            const classAvg = course.classAverageScore10 !== null && course.classAverageScore10 !== undefined
                ? Math.max(0, Math.min(10, Number(course.classAverageScore10)))
                : studentScore;

            const centerX = padLeft + slotWidth * idx + slotWidth / 2;
            const barHeight = studentScore !== null ? (studentScore / 10) * plotHeight : 0;
            const barY = padTop + plotHeight - barHeight;
            const lineY = classAvg !== null ? padTop + plotHeight - (classAvg / 10) * plotHeight : null;

            const components = Array.isArray(course.components) ? course.components : [];
            const totalComps = Number(course.totalComponentsCount ?? components.length);
            const assessedComps = Number(
                course.assessedComponentsCount
                ?? components.filter((comp) => comp?.score10 !== null && comp?.score10 !== undefined).length
            );
            const isProvisional = course.isProvisional !== undefined
                ? Boolean(course.isProvisional)
                : (studentScore !== null && totalComps > 0 && assessedComps < totalComps);

            return {
                index: idx,
                courseId: course.courseId || idx,
                courseCode: course.courseCode,
                classCode: course.classCode && course.classCode !== 'Lớp học phần' ? course.classCode : course.courseCode,
                courseName: course.courseName,
                studentScore,
                classAvg,
                isProvisional,
                assessedComps,
                totalComps,
                centerX,
                slotX: padLeft + slotWidth * idx,
                slotWidth,
                barX: centerX - barWidth / 2,
                barY,
                barWidth,
                barHeight,
                lineY,
            };
        });

        const linePoints = bars
            .filter((b) => b.lineY !== null)
            .map((b) => ({ x: b.centerX, y: b.lineY, score: b.classAvg, index: b.index }));

        return {
            svgWidth,
            svgHeight,
            padLeft,
            padRight,
            padTop,
            padBottom,
            plotWidth,
            plotHeight,
            bars,
            linePoints,
            smoothPath: buildSmoothSvgPath(linePoints),
        };
    }, [chartCourses]);

    const hoveredBar = hoveredBarIndex !== null ? chartGeometry.bars[hoveredBarIndex] || null : null;

    return (
        <section className="student-overview-academic-grid" aria-label="Kết quả học tập và lớp học phần theo học kỳ">
            {/* Khối 1: Kết quả học tập (Biểu đồ Cột Điểm của bạn + Đường Điểm TB lớp học phần) */}
            <article className="student-panel student-academic-widget">
                <div className="student-academic-widget__head">
                    <h2>Kết quả học tập</h2>
                    <select
                        className="student-academic-widget__select"
                        aria-label="Chọn học kỳ kết quả học tập"
                        value={chartSemester}
                        onChange={(e) => {
                            setChartSemester(e.target.value);
                            setHoveredBarIndex(null);
                            setAnimSeed((s) => s + 1);
                        }}
                    >
                        {semesterOptions.length === 0 ? (
                            <option value="ALL">HK1 - 2026-2027</option>
                        ) : (
                            <>
                                {semesterOptions.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                                {semesterOptions.length > 1 && (
                                    <option value="ALL">Tất cả học kỳ</option>
                                )}
                            </>
                        )}
                    </select>
                </div>

                {loading ? (
                    <div className="student-academic-widget__empty">
                        <span>Đang tải biểu đồ kết quả học tập...</span>
                    </div>
                ) : chartGeometry.bars.length === 0 ? (
                    <div className="student-academic-widget__empty">
                        <TrendingUp size={22} />
                        <strong>Chưa có dữ liệu điểm học phần trong học kỳ này</strong>
                        <span>Điểm tổng kết môn và điểm trung bình lớp học phần sẽ hiển thị trực quan tại đây sau khi có kết quả bài thi.</span>
                    </div>
                ) : (
                    <div className="student-learning-chart" key={animSeed}>
                        <div className="student-learning-chart__stage">
                            <span className="student-learning-chart__axis-label is-left">
                                Điểm TB lớp học phần
                            </span>

                            <div className="student-learning-chart__canvas">
                                {hoveredBar && (
                                    <div
                                        className="student-learning-chart__tooltip"
                                        style={{
                                            left: `${Math.min(82, Math.max(18, (hoveredBar.centerX / chartGeometry.svgWidth) * 100))}%`,
                                        }}
                                    >
                                        <strong>{hoveredBar.courseName} ({hoveredBar.classCode})</strong>
                                        <div className="student-learning-chart__tooltip-row">
                                            <span className="is-student-dot" />
                                            <span>
                                                {hoveredBar.isProvisional && hoveredBar.totalComps > 0
                                                    ? `Điểm tạm tính (${hoveredBar.assessedComps}/${hoveredBar.totalComps} cột):`
                                                    : 'Điểm của bạn:'}
                                            </span>
                                            <b>{hoveredBar.studentScore !== null ? `${hoveredBar.studentScore.toFixed(1)} / 10` : 'Chưa có'}</b>
                                        </div>
                                        <div className="student-learning-chart__tooltip-row">
                                            <span className="is-class-dot" />
                                            <span>Điểm TB lớp:</span>
                                            <b>{hoveredBar.classAvg !== null ? `${hoveredBar.classAvg.toFixed(1)} / 10` : 'Chưa có'}</b>
                                        </div>
                                    </div>
                                )}

                                <svg
                                    viewBox={`0 0 ${chartGeometry.svgWidth} ${chartGeometry.svgHeight}`}
                                    className="student-learning-chart__svg"
                                    role="img"
                                    aria-label="Biểu đồ so sánh điểm của bạn và điểm trung bình lớp học phần"
                                    onMouseLeave={() => setHoveredBarIndex(null)}
                                >
                                    <defs>
                                        <linearGradient id="studentScoreBarGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#fb7185" />
                                            <stop offset="35%" stopColor="#f97352" />
                                            <stop offset="100%" stopColor="#ea580c" />
                                        </linearGradient>
                                    </defs>

                                    {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                                        const y = chartGeometry.padTop + chartGeometry.plotHeight * ratio;
                                        return (
                                            <line
                                                key={ratio}
                                                x1={chartGeometry.padLeft}
                                                y1={y}
                                                x2={chartGeometry.svgWidth - chartGeometry.padRight}
                                                y2={y}
                                                stroke={ratio === 1 ? '#475569' : '#e2e8f0'}
                                                strokeWidth={ratio === 1 ? '1.5' : '1'}
                                            />
                                        );
                                    })}

                                    {/* Cột Điểm của sinh viên + Vùng Hover tương tác */}
                                    {chartGeometry.bars.map((bar, idx) => {
                                        const isHovered = hoveredBarIndex === idx;
                                        return (
                                            <g
                                                key={bar.courseId}
                                                className={`student-learning-chart__bar-group ${isHovered ? 'is-hovered' : ''}`}
                                                onMouseEnter={() => setHoveredBarIndex(idx)}
                                                onClick={() => onNavigate?.('gradebook')}
                                            >
                                                {/* Vùng bắt hover rộng toàn bộ cột (không tô nền mờ phía sau) */}
                                                <rect
                                                    x={bar.slotX + 4}
                                                    y={chartGeometry.padTop}
                                                    width={Math.max(10, bar.slotWidth - 8)}
                                                    height={chartGeometry.plotHeight}
                                                    rx="6"
                                                    fill="transparent"
                                                    className="student-learning-chart__hover-slot"
                                                />
                                                {bar.studentScore !== null ? (
                                                    <>
                                                        <rect
                                                            x={bar.barX}
                                                            y={bar.barY}
                                                            width={bar.barWidth}
                                                            height={Math.max(bar.barHeight, 4)}
                                                            rx="5"
                                                            fill="url(#studentScoreBarGrad)"
                                                            className="student-learning-chart__bar-rect"
                                                            style={{ animationDelay: `${idx * 70}ms` }}
                                                        />
                                                        <text
                                                            x={bar.centerX}
                                                            y={Math.max(14, bar.barY - 8)}
                                                            textAnchor="middle"
                                                            className="student-learning-chart__score-text"
                                                        >
                                                            {Number(bar.studentScore.toFixed(1))}
                                                        </text>
                                                    </>
                                                ) : (
                                                    <text
                                                        x={bar.centerX}
                                                        y={chartGeometry.padTop + chartGeometry.plotHeight - 8}
                                                        textAnchor="middle"
                                                        className="student-learning-chart__pending-text"
                                                    >
                                                        Chưa có
                                                    </text>
                                                )}
                                            </g>
                                        );
                                    })}

                                    {/* Đường cong Điểm TB lớp học phần */}
                                    {chartGeometry.smoothPath && (
                                        <path
                                            d={chartGeometry.smoothPath}
                                            fill="none"
                                            stroke="#f59e0b"
                                            strokeWidth="2.4"
                                            className="student-learning-chart__line-path"
                                        />
                                    )}
                                    {chartGeometry.linePoints.map((pt, idx) => {
                                        const isHovered = hoveredBarIndex === pt.index;
                                        return (
                                            <circle
                                                key={idx}
                                                cx={pt.x}
                                                cy={pt.y}
                                                r={isHovered ? '6.5' : '4.5'}
                                                fill="#fbbf24"
                                                stroke="#ffffff"
                                                strokeWidth={isHovered ? '2.2' : '1.6'}
                                                className="student-learning-chart__line-dot"
                                                onMouseEnter={() => setHoveredBarIndex(pt.index)}
                                            />
                                        );
                                    })}
                                </svg>

                                <div
                                    className="student-learning-chart__xlabels"
                                    style={{
                                        gridTemplateColumns: `repeat(${chartGeometry.bars.length}, minmax(0, 1fr))`,
                                    }}
                                >
                                    {chartGeometry.bars.map((bar, idx) => (
                                        <button
                                            key={bar.courseId}
                                            type="button"
                                            className={`student-learning-chart__xlabel ${hoveredBarIndex === idx ? 'is-hovered' : ''}`}
                                            onMouseEnter={() => setHoveredBarIndex(idx)}
                                            onMouseLeave={() => setHoveredBarIndex(null)}
                                            onClick={() => onNavigate?.('gradebook')}
                                            title={`${bar.courseName} (${bar.classCode || bar.courseCode})`}
                                        >
                                            {bar.courseName}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <span className="student-learning-chart__axis-label is-right">
                                Điểm của bạn
                            </span>
                        </div>

                        <div className="student-learning-chart__legend">
                            <span className="student-learning-chart__legend-item">
                                <i className="student-learning-chart__dot is-student" aria-hidden="true" />
                                <span>Điểm của bạn</span>
                            </span>
                            <span className="student-learning-chart__legend-item">
                                <i className="student-learning-chart__dot is-class" aria-hidden="true" />
                                <span>Điểm TB lớp học phần</span>
                            </span>
                        </div>
                    </div>
                )}
            </article>

            {/* Khối 2: Lớp học phần theo học kỳ (Mã lớp học phần, Tên môn học/học phần, Số tín chỉ) */}
            <article className="student-panel student-academic-widget">
                <div className="student-academic-widget__head">
                    <h2>Lớp học phần</h2>
                    <select
                        className="student-academic-widget__select"
                        aria-label="Chọn học kỳ lớp học phần"
                        value={classSemester}
                        onChange={(e) => setClassSemester(e.target.value)}
                    >
                        {semesterOptions.length === 0 ? (
                            <option value="ALL">HK1 - 2026-2027</option>
                        ) : (
                            <>
                                {semesterOptions.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                                {semesterOptions.length > 1 && (
                                    <option value="ALL">Tất cả học kỳ</option>
                                )}
                            </>
                        )}
                    </select>
                </div>

                <div className="student-enrolled-classes-table-wrap">
                    <table className="student-enrolled-classes-table" aria-label="Danh sách lớp học phần trong học kỳ">
                        <thead>
                            <tr>
                                <th style={{ textAlign: 'left' }}>Môn học/học phần</th>
                                <th style={{ width: '90px', textAlign: 'center' }}>Số tín chỉ</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={2} className="student-enrolled-classes-empty">
                                        Đang tải danh sách lớp học phần...
                                    </td>
                                </tr>
                            ) : classCourses.length === 0 ? (
                                <tr>
                                    <td colSpan={2} className="student-enrolled-classes-empty">
                                        <BookOpen size={18} />
                                        <span>Chưa có lớp học phần đăng ký trong học kỳ này.</span>
                                    </td>
                                </tr>
                            ) : (
                                classCourses.map((course) => (
                                    <tr key={course.courseId || course.classCode}>
                                        <td>
                                            <button
                                                type="button"
                                                className="student-enrolled-class-link"
                                                onClick={() => onNavigate?.('gradebook')}
                                                title="Xem chi tiết bảng điểm học phần"
                                            >
                                                <span className="student-enrolled-class-code">
                                                    {course.classCode && course.classCode !== 'Lớp học phần'
                                                        ? course.classCode
                                                        : course.courseCode}
                                                </span>
                                                <span className="student-enrolled-class-name">
                                                    {course.courseName}
                                                </span>
                                            </button>
                                        </td>
                                        <td className="student-enrolled-class-credits">
                                            {course.credits}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </article>
        </section>
    );
}
