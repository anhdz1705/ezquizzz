import { useEffect, useMemo, useRef, useState } from 'react';
import {
    ArrowRight,
    Plus,
    RotateCcw,
    Trash2,
    Trophy,
    X,
} from 'lucide-react';
import './RandomWheelPage.css';
import PublicFooter from '@/shared/ui/PublicFooter';

const DEFAULT_OPTIONS = [
    'Nhóm 1',
    'Nhóm 2',
    'Nhóm 3',
    'Nhóm 4',
    'Nhóm 5',
    'Nhóm 6',
];

const WHEEL_COLORS = [
    '#3e65fe',
    '#8b5cf6',
    '#14b8a6',
    '#f59e0b',
    '#ec4899',
    '#22c55e',
    '#06b6d4',
    '#ef4444',
];

const SPIN_DURATION_MS = 7200;

function createOption(label, index = Date.now()) {
    return {
        id: `${index}-${Math.random().toString(36).slice(2, 8)}`,
        label,
    };
}

function normalizeOptions(text) {
    return text
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 24);
}

function getElementRotation(element) {
    if (!element) return 0;
    const transform = window.getComputedStyle(element).transform;
    if (!transform || transform === 'none') return 0;

    const values = transform.match(/matrix(?:3d)?\((.+)\)/)?.[1]
        ?.split(',')
        .map((value) => Number.parseFloat(value.trim()));

    if (!values?.length) return 0;
    const angle = Math.atan2(values[1], values[0]) * (180 / Math.PI);
    return (angle + 360) % 360;
}

export default function RandomWheelPage() {
    const [options, setOptions] = useState(() => DEFAULT_OPTIONS.map(createOption));
    const [newOption, setNewOption] = useState('');
    const [bulkText, setBulkText] = useState(DEFAULT_OPTIONS.join('\n'));
    const [rotation, setRotation] = useState(0);
    const [spinning, setSpinning] = useState(false);
    const [winner, setWinner] = useState(null);
    const [showCelebration, setShowCelebration] = useState(false);
    const [history, setHistory] = useState([]);
    const [removeWinner, setRemoveWinner] = useState(false);
    const spinTimer = useRef(null);
    const spinFrame = useRef(null);
    const wheelRef = useRef(null);

    useEffect(() => () => {
        window.clearTimeout(spinTimer.current);
        window.cancelAnimationFrame(spinFrame.current);
    }, []);

    const wheelOptions = useMemo(() => options.filter((item) => item.label.trim()), [options]);
    const sliceSize = wheelOptions.length ? 360 / wheelOptions.length : 360;
    const canSpin = !spinning && wheelOptions.length >= 2;

    const wheelBackground = useMemo(() => {
        if (!wheelOptions.length) return '#e2e8f0';
        return `conic-gradient(${wheelOptions.map((item, index) => {
            const start = index * sliceSize;
            const end = (index + 1) * sliceSize;
            return `${WHEEL_COLORS[index % WHEEL_COLORS.length]} ${start}deg ${end}deg`;
        }).join(', ')})`;
    }, [sliceSize, wheelOptions]);

    const addOption = () => {
        const label = newOption.trim();
        if (!label || options.length >= 24) return;
        setOptions((current) => [...current, createOption(label)]);
        setBulkText((current) => `${current.trim()}\n${label}`.trim());
        setNewOption('');
    };

    const updateOption = (id, value) => {
        setOptions((current) => current.map((item) => (
            item.id === id ? { ...item, label: value } : item
        )));
    };

    const removeOption = (id) => {
        setOptions((current) => {
            const next = current.filter((item) => item.id !== id);
            setBulkText(next.map((item) => item.label).join('\n'));
            return next;
        });
    };

    const applyBulkText = () => {
        const next = normalizeOptions(bulkText);
        if (!next.length) return;
        setOptions(next.map(createOption));
    };

    const resetOptions = () => {
        const next = DEFAULT_OPTIONS.map(createOption);
        setOptions(next);
        setBulkText(DEFAULT_OPTIONS.join('\n'));
        setWinner(null);
        setShowCelebration(false);
        setHistory([]);
        setRotation(0);
    };

    const spinWheel = () => {
        if (!canSpin) return;

        const selectedIndex = Math.floor(Math.random() * wheelOptions.length);
        const selected = wheelOptions[selectedIndex];
        const centerAngle = selectedIndex * sliceSize + sliceSize / 2;
        const desiredAngle = (360 - centerAngle) % 360;
        const baseAngle = ((rotation % 360) + 360) % 360;
        const currentAngle = getElementRotation(wheelRef.current);
        const idleOffset = (currentAngle - baseAngle + 360) % 360;
        const currentRotation = rotation + idleOffset;
        const extraTurns = 6 + Math.floor(Math.random() * 3);
        const targetRotation = currentRotation + extraTurns * 360 + ((desiredAngle - currentAngle + 360) % 360);

        setWinner(null);
        setShowCelebration(false);
        setSpinning(true);
        setRotation(currentRotation);

        window.clearTimeout(spinTimer.current);
        window.cancelAnimationFrame(spinFrame.current);
        spinFrame.current = window.requestAnimationFrame(() => {
            spinFrame.current = window.requestAnimationFrame(() => {
                setRotation(targetRotation);
                spinTimer.current = window.setTimeout(() => {
                    setWinner(selected);
                    setShowCelebration(true);
                    setHistory((current) => [selected.label, ...current].slice(0, 8));
                    setSpinning(false);
                    if (removeWinner && wheelOptions.length > 2) {
                        setOptions((current) => {
                            const next = current.filter((item) => item.id !== selected.id);
                            setBulkText(next.map((item) => item.label).join('\n'));
                            return next;
                        });
                    }
                }, SPIN_DURATION_MS);
            });
        });
    };

    return (
        <div style={{ minHeight: 'calc(100vh - 72px)', display: 'flex', flexDirection: 'column' }}>
            <main className="wheel-page page-fade-in" style={{ flex: 1 }}>
            <section className="wheel-tool">
                <div className="wheel-board">
                    <div className="wheel-board__head">
                        <div>
                            <span>Công cụ</span>
                            <h1>Vòng quay ngẫu nhiên</h1>
                        </div>
                        {winner && (
                            <div className="wheel-winner-pill">
                                <Trophy size={17} />
                                <strong>{winner.label}</strong>
                            </div>
                        )}
                    </div>

                    <div className={`wheel-stage ${spinning ? 'is-spinning' : ''} ${canSpin ? 'can-spin' : ''} ${winner && !spinning ? 'has-winner' : ''}`}>
                        <div className="wheel-pointer" aria-hidden="true" />
                        <div
                            ref={wheelRef}
                            className={`wheel-disc ${spinning ? 'is-spinning' : ''} ${winner && !spinning && showCelebration ? 'is-settled' : ''} ${canSpin && !showCelebration ? 'is-idle' : ''}`}
                            style={{ '--wheel-rotation': `${rotation}deg`, background: wheelBackground }}
                            aria-label="Vòng quay lựa chọn"
                            aria-disabled={!canSpin}
                            role="button"
                            tabIndex={canSpin ? 0 : -1}
                            onClick={spinWheel}
                            onKeyDown={(event) => {
                                if ((event.key === 'Enter' || event.key === ' ') && canSpin) {
                                    event.preventDefault();
                                    spinWheel();
                                }
                            }}
                        >
                            {wheelOptions.map((item, index) => {
                                const angle = index * sliceSize + sliceSize / 2;
                                return (
                                    <span
                                        className="wheel-label"
                                        key={item.id}
                                        style={{ '--label-angle': `${angle}deg` }}
                                    >
                                        {item.label}
                                    </span>
                                );
                            })}
                        </div>
                        <span className="wheel-hub">
                            <strong>{spinning ? 'Đang quay...' : 'Quay ngay'}</strong>
                        </span>
                    </div>

                    <div className="wheel-actions">
                        <button type="button" className="wheel-soft-button" onClick={resetOptions}>
                            <RotateCcw size={16} />
                            Đặt lại
                        </button>
                        <label className="wheel-toggle">
                            <input
                                type="checkbox"
                                checked={removeWinner}
                                onChange={(event) => setRemoveWinner(event.target.checked)}
                            />
                            <span>Loại lựa chọn đã trúng</span>
                        </label>
                    </div>
                </div>

                <aside className="wheel-control-panel">
                    <div className="wheel-panel-section">
                        <div className="wheel-panel-head">
                            <h2>Danh sách quay</h2>
                            <span>{wheelOptions.length}/24</span>
                        </div>

                        <div className="wheel-add-row">
                            <input
                                value={newOption}
                                onChange={(event) => setNewOption(event.target.value)}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter') addOption();
                                }}
                                placeholder="Thêm lựa chọn"
                            />
                            <button type="button" onClick={addOption} disabled={!newOption.trim() || options.length >= 24} aria-label="Thêm lựa chọn">
                                <Plus size={18} />
                            </button>
                        </div>

                        <div className="wheel-option-list">
                            {options.map((item, index) => (
                                <div className="wheel-option-row" key={item.id}>
                                    <span style={{ background: WHEEL_COLORS[index % WHEEL_COLORS.length] }} />
                                    <input
                                        value={item.label}
                                        onChange={(event) => updateOption(item.id, event.target.value)}
                                    />
                                    <button type="button" onClick={() => removeOption(item.id)} disabled={options.length <= 2} aria-label="Xóa lựa chọn">
                                        <X size={15} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="wheel-panel-section">
                        <div className="wheel-panel-head">
                            <h2>Dán nhanh</h2>
                            <button type="button" onClick={applyBulkText}>Áp dụng</button>
                        </div>
                        <textarea
                            value={bulkText}
                            onChange={(event) => setBulkText(event.target.value)}
                            rows={5}
                            placeholder="Mỗi dòng là một lựa chọn"
                        />
                    </div>

                    <div className="wheel-panel-section">
                        <div className="wheel-panel-head">
                            <h2>Lịch sử</h2>
                            <button type="button" onClick={() => setHistory([])} disabled={!history.length}>
                                <Trash2 size={14} />
                            </button>
                        </div>
                        {history.length ? (
                            <ol className="wheel-history">
                                {history.map((item, index) => (
                                    <li key={`${item}-${index}`}>
                                        <span>{index + 1}</span>
                                        <strong>{item}</strong>
                                    </li>
                                ))}
                            </ol>
                        ) : (
                            <p className="wheel-empty">Chưa có kết quả.</p>
                        )}
                    </div>
                </aside>
            </section>

            {showCelebration && winner && (
                <div className="wheel-celebration" role="dialog" aria-modal="true" aria-labelledby="wheel-winner-title">
                    <div className="wheel-confetti" aria-hidden="true">
                        {Array.from({ length: 22 }).map((_, index) => (
                            <span
                                key={index}
                                style={{
                                    '--confetti-left': `${8 + ((index * 19) % 84)}%`,
                                    '--confetti-delay': `${(index % 8) * 0.08}s`,
                                    '--confetti-color': WHEEL_COLORS[index % WHEEL_COLORS.length],
                                    '--confetti-rotate': `${(index % 6) * 28}deg`,
                                }}
                            />
                        ))}
                    </div>
                    <div className="wheel-celebration__card">
                        <button
                            type="button"
                            className="wheel-celebration__close"
                            onClick={() => setShowCelebration(false)}
                            aria-label="Đóng kết quả"
                        >
                            <X size={16} />
                        </button>
                        <span className="wheel-celebration__badge">
                            <Trophy size={34} />
                        </span>
                        <p>Chúc mừng</p>
                        <h2 id="wheel-winner-title">{winner.label}</h2>
                        <span className="wheel-celebration__note">Đã được chọn từ vòng quay ngẫu nhiên</span>
                        <div className="wheel-celebration__actions">
                            <button
                                type="button"
                                className="wheel-celebration__primary"
                                onClick={() => {
                                    setShowCelebration(false);
                                    spinWheel();
                                }}
                            >
                                Quay tiếp
                                <ArrowRight size={16} />
                            </button>
                            <button
                                type="button"
                                className="wheel-celebration__secondary"
                                onClick={() => setShowCelebration(false)}
                            >
                                Đóng
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
            <PublicFooter />
        </div>
    );
}
