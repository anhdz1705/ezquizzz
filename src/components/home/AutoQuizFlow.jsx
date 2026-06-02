import { useEffect, useMemo, useRef, useState } from 'react';
import {
    BookOpen,
    BrainCircuit,
    Check,
    CheckCircle2,
    FileQuestion,
    Grip,
    Image as ImageIcon,
    ListChecks,
    Sparkles,
    Wand2,
} from 'lucide-react';
import './AutoQuizFlow.css';

const CANVAS = { width: 1500, height: 900 };
const NODE = { width: 324, height: 172 };

const initialNodes = [
    {
        id: 'quiz-file',
        title: 'Upload đề thi trắc nghiệm',
        subtitle: 'Tải lên file đề thi có sẵn',
        x: 0,
        y: 0,
        tone: 'blue',
        step: 1,
        status: 'ready',
        Icon: FileQuestion,
    },
    {
        id: 'lesson',
        title: 'Upload bài giảng',
        subtitle: 'Tài liệu học tập, giáo trình',
        x: 0,
        y: 250,
        tone: 'indigo',
        step: 1,
        status: 'ready',
        Icon: BookOpen,
    },
    {
        id: 'image',
        title: 'Upload hình ảnh',
        subtitle: 'Ảnh chụp tài liệu, bảng viết',
        x: 0,
        y: 500,
        tone: 'violet',
        step: 1,
        status: 'done',
        Icon: ImageIcon,
    },
    {
        id: 'prompt',
        title: 'Tạo từ Prompt',
        subtitle: 'Mô tả chủ đề và mức độ',
        x: 0,
        y: 750,
        tone: 'amber',
        step: 1,
        status: 'ready',
        Icon: Wand2,
    },
    {
        id: 'analysis',
        title: 'Phân tích tài liệu',
        subtitle: 'AI trích xuất ý chính, chủ đề, mức độ',
        x: 450,
        y: 350,
        tone: 'cyan',
        step: 2,
        status: 'done',
        Icon: BrainCircuit,
    },
    {
        id: 'generate',
        title: 'Tạo câu hỏi trắc nghiệm',
        subtitle: 'Sinh câu hỏi, đáp án và giải thích',
        x: 850,
        y: 350,
        tone: 'purple',
        step: 3,
        status: 'processing',
        Icon: ListChecks,
    },
    {
        id: 'review',
        title: 'Kiểm duyệt & lưu đề thi',
        subtitle: 'Giảng viên chỉnh sửa và xuất bản',
        x: 1250,
        y: 350,
        tone: 'mint',
        step: 4,
        status: 'ready',
        Icon: CheckCircle2,
    },
];

const edges = [
    { id: 'quiz-analysis', source: 'quiz-file', target: 'analysis', tone: 'blue' },
    { id: 'lesson-analysis', source: 'lesson', target: 'analysis', tone: 'blue' },
    { id: 'image-analysis', source: 'image', target: 'analysis', tone: 'blue' },
    { id: 'prompt-analysis', source: 'prompt', target: 'analysis', tone: 'amber' },
    { id: 'analysis-generate', source: 'analysis', target: 'generate', tone: 'cyan' },
    { id: 'generate-review', source: 'generate', target: 'review', tone: 'blue' },
];

const sourceNodeIds = initialNodes.filter((node) => node.step === 1).map((node) => node.id);
const sharedFlowNodeIds = ['analysis', 'generate', 'review'];
const flowStageCount = sharedFlowNodeIds.length + 1;

function getRunNodeIds(sourceIndex) {
    return [sourceNodeIds[sourceIndex], ...sharedFlowNodeIds];
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function getNodeCenter(node) {
    return {
        x: node.x + NODE.width / 2,
        y: node.y + NODE.height / 2,
    };
}

function getEdgePath(source, target) {
    const start = { x: source.x + NODE.width, y: getNodeCenter(source).y };
    const end = { x: target.x, y: getNodeCenter(target).y };
    const midX = start.x + Math.max(44, (end.x - start.x) * 0.5);
    const offset = 20;
    const radius = 10;

    if (Math.abs(start.y - end.y) < 4) {
        return `M ${start.x} ${start.y} L ${start.x + offset} ${start.y} L ${end.x - offset} ${end.y} L ${end.x} ${end.y}`;
    }

    const direction = end.y > start.y ? 1 : -1;

    return [
        `M ${start.x} ${start.y}`,
        `L ${start.x + offset} ${start.y}`,
        `L ${midX - radius} ${start.y}`,
        `Q ${midX} ${start.y} ${midX} ${start.y + direction * radius}`,
        `L ${midX} ${end.y - direction * radius}`,
        `Q ${midX} ${end.y} ${midX + radius} ${end.y}`,
        `L ${end.x - offset} ${end.y}`,
        `L ${end.x} ${end.y}`,
    ].join(' ');
}

function StatusPill({ node, isActive }) {
    if (node.status === 'done' && !isActive) {
        return <span className="aqf-status aqf-status--done"><Check size={16} strokeWidth={3} /></span>;
    }

    if (isActive || node.status === 'processing') {
        return <span className="aqf-status aqf-status--processing">{node.step}</span>;
    }

    return <span className="aqf-status">{node.step}</span>;
}

function FlowNode({ node, isActive, onPointerDown }) {
    const Icon = node.Icon;
    const hasLeftHandle = ['analysis', 'generate', 'review'].includes(node.id);
    const hasRightHandle = node.id !== 'review';
    const showWork = isActive && ['analysis', 'generate', 'review'].includes(node.id);

    return (
        <button
            type="button"
            className={`aqf-node aqf-node--${node.tone} ${isActive ? 'is-active' : ''}`}
            style={{ transform: `translate(${node.x}px, ${node.y}px)` }}
            onPointerDown={(event) => onPointerDown(event, node)}
            aria-label={`${node.title}: ${node.subtitle}`}
        >
            {hasLeftHandle && <span className="aqf-handle aqf-handle--left" />}
            <span className="aqf-node__drag"><Grip size={13} /></span>
            <span className="aqf-node__top">
                <span className="aqf-node__icon"><Icon size={26} /></span>
                <StatusPill node={node} isActive={isActive} />
            </span>
            <strong>{node.title}</strong>
            <small>{node.subtitle}</small>
            {showWork && (
                <span className="aqf-node__work">
                    <span />
                    Đang xử lý...
                </span>
            )}
            {hasRightHandle && <span className="aqf-handle aqf-handle--right" />}
        </button>
    );
}

export default function AutoQuizFlow() {
    const stageRef = useRef(null);
    const wrapRef = useRef(null);
    const dragRef = useRef(null);
    const resumeTimerRef = useRef(null);
    const [nodes, setNodes] = useState(initialNodes);
    const [flowRun, setFlowRun] = useState({ sourceIndex: 2, stageIndex: 1 });
    const [paused, setPaused] = useState(false);
    const [scale, setScale] = useState(1);
    const currentRunNodeIds = useMemo(() => getRunNodeIds(flowRun.sourceIndex), [flowRun.sourceIndex]);
    const activeNodeId = currentRunNodeIds[flowRun.stageIndex];

    const displayNodes = useMemo(() => {
        return nodes.map((node) => {
            const runIndex = currentRunNodeIds.indexOf(node.id);

            if (runIndex === -1) {
                return { ...node, status: 'ready' };
            }

            if (runIndex < flowRun.stageIndex) {
                return { ...node, status: 'done' };
            }

            if (runIndex === flowRun.stageIndex) {
                return { ...node, status: 'processing' };
            }

            return { ...node, status: 'ready' };
        });
    }, [currentRunNodeIds, flowRun.stageIndex, nodes]);

    const nodeMap = useMemo(() => {
        return displayNodes.reduce((map, node) => {
            map[node.id] = node;
            return map;
        }, {});
    }, [displayNodes]);

    useEffect(() => {
        if (paused) return undefined;

        const timer = setInterval(() => {
            setFlowRun((current) => {
                if (current.stageIndex < flowStageCount) {
                    return { ...current, stageIndex: current.stageIndex + 1 };
                }

                return {
                    sourceIndex: (current.sourceIndex + 1) % sourceNodeIds.length,
                    stageIndex: 0,
                };
            });
        }, 1650);

        return () => clearInterval(timer);
    }, [paused]);

    useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return undefined;

        const updateScale = () => {
            const nextScale = clamp((stage.clientWidth - 96) / CANVAS.width, 0.44, 0.62);
            setScale(nextScale);
        };
        const observer = new ResizeObserver(updateScale);

        updateScale();
        observer.observe(stage);

        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const handleMove = (event) => {
            const drag = dragRef.current;
            const rect = wrapRef.current?.getBoundingClientRect();
            if (!drag || !rect) return;

            const scale = rect.width / CANVAS.width;
            const x = clamp((event.clientX - rect.left) / scale - drag.offsetX, 0, CANVAS.width - NODE.width);
            const y = clamp((event.clientY - rect.top) / scale - drag.offsetY, 0, CANVAS.height - NODE.height);

            setNodes((current) => current.map((node) => (
                node.id === drag.id ? { ...node, x, y } : node
            )));
        };

        const handleUp = () => {
            if (!dragRef.current) return;
            dragRef.current = null;
            resumeTimerRef.current = setTimeout(() => setPaused(false), 1800);
        };

        window.addEventListener('pointermove', handleMove);
        window.addEventListener('pointerup', handleUp);

        return () => {
            window.removeEventListener('pointermove', handleMove);
            window.removeEventListener('pointerup', handleUp);
            clearTimeout(resumeTimerRef.current);
        };
    }, []);

    const pauseBriefly = () => {
        clearTimeout(resumeTimerRef.current);
        setPaused(true);
        resumeTimerRef.current = setTimeout(() => setPaused(false), 2600);
    };

    const handleNodePointerDown = (event, node) => {
        if (event.button !== undefined && event.button !== 0) return;
        const rect = wrapRef.current?.getBoundingClientRect();
        if (!rect) return;

        clearTimeout(resumeTimerRef.current);
        setPaused(true);
        if (sourceNodeIds.includes(node.id)) {
            setFlowRun({ sourceIndex: sourceNodeIds.indexOf(node.id), stageIndex: 0 });
        } else {
            const sharedIndex = sharedFlowNodeIds.indexOf(node.id);

            if (sharedIndex !== -1) {
                setFlowRun((current) => ({ ...current, stageIndex: sharedIndex + 1 }));
            }
        }
        event.currentTarget.setPointerCapture?.(event.pointerId);

        const scale = rect.width / CANVAS.width;
        dragRef.current = {
            id: node.id,
            offsetX: (event.clientX - rect.left) / scale - node.x,
            offsetY: (event.clientY - rect.top) / scale - node.y,
        };
    };

    return (
        <section className="aqf-section">
            <div className="aqf-shell">
                <div className="aqf-heading">
                    <span><Sparkles size={15} /> AI Workflow</span>
                    <h2>Quy trình tạo đề thi tự động</h2>
                    <p>Biến tài liệu, hình ảnh hoặc prompt thành đề thi có cấu trúc rõ ràng, sẵn sàng kiểm duyệt và xuất bản.</p>
                </div>

                <div className="aqf-stage" ref={stageRef} onPointerEnter={pauseBriefly} onPointerLeave={() => setPaused(false)}>
                    <div className="aqf-grid" />
                    <div className="aqf-canvas" ref={wrapRef} style={{ '--aqf-scale': scale }}>
                        <svg className="aqf-edges" viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`} aria-hidden="true">
                            {edges.map((edge) => {
                                const source = nodeMap[edge.source];
                                const target = nodeMap[edge.target];
                                const sourceRunIndex = currentRunNodeIds.indexOf(edge.source);
                                const targetRunIndex = currentRunNodeIds.indexOf(edge.target);
                                const isCurrentRunEdge = sourceRunIndex !== -1 && targetRunIndex === sourceRunIndex + 1;
                                const activeEdgeIndex = flowRun.stageIndex === 0 ? 0 : flowRun.stageIndex - 1;
                                const isActive = Boolean(activeNodeId) && isCurrentRunEdge && sourceRunIndex === activeEdgeIndex;

                                return (
                                    <path
                                        key={edge.id}
                                        className={`aqf-edge aqf-edge--${edge.tone} ${isActive ? 'is-dashed is-active' : ''}`}
                                        d={getEdgePath(source, target)}
                                    />
                                );
                            })}
                        </svg>

                        {displayNodes.map((node) => (
                            <FlowNode
                                key={node.id}
                                node={node}
                                isActive={node.id === activeNodeId}
                                onPointerDown={handleNodePointerDown}
                            />
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}
