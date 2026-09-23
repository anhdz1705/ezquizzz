import { Check, Flame } from 'lucide-react';

function formatLocalYYYYMMDD(d) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

export default function ActivityStreak({ history }) {
    const activeDays = new Set();
    (history?.data || []).forEach((item) => {
        if (!item.date) return;
        const parts = item.date.split('/'); // DD/MM/YYYY
        if (parts.length === 3) {
            const key = `${parts[2]}-${parts[1]}-${parts[0]}`; // YYYY-MM-DD
            activeDays.add(key);
        }
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = formatLocalYYYYMMDD(today);

    // Find Monday of current week
    const currentDay = today.getDay(); // 0 is Sunday
    const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diffToMonday);

    const currentWeek = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        return d;
    });

    const dayLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

    // Calculate streak backwards
    let streakCount = 0;
    let checkDate = new Date(today);

    if (!activeDays.has(todayStr)) {
        checkDate.setDate(checkDate.getDate() - 1);
    }

    for (let i = 0; i < 365; i++) {
        const checkStr = formatLocalYYYYMMDD(checkDate);
        if (activeDays.has(checkStr)) {
            streakCount++;
            checkDate.setDate(checkDate.getDate() - 1);
        } else {
            break;
        }
    }

    const totalActiveThisWeek = currentWeek.filter((d) => activeDays.has(formatLocalYYYYMMDD(d))).length;
    const weeklyProgress = Math.round((totalActiveThisWeek / 7) * 100);
    const streakTier = streakCount >= 7
        ? 'is-blazing'
        : streakCount >= 3
            ? 'is-building'
            : streakCount > 0
                ? 'is-started'
                : 'is-idle';

    return (
        <section className={`student-streak ${streakTier}`}>
            <div className="student-streak__info">
                <span className="student-streak__emblem" aria-hidden="true">
                    <Flame size={20} />
                </span>
                <div>
                    <span className="student-streak__eyebrow">Chuỗi học tập</span>
                    <strong>{streakCount > 0 ? `${streakCount} ngày liên tiếp` : 'Bắt đầu streak hôm nay'}</strong>
                    <span>{streakCount >= 7 ? 'Phong độ xuất sắc — hãy giữ nhịp!' : 'Hoàn thành một quiz mỗi ngày để duy trì chuỗi.'}</span>
                </div>
            </div>
            <div className="student-streak__progress-block">
                <div className="student-streak__progress-head">
                    <span>Mục tiêu tuần</span>
                    <strong>{totalActiveThisWeek}/7 ngày</strong>
                </div>
                <div
                    className="student-streak__progress-track"
                    role="progressbar"
                    aria-label={`Mục tiêu hoạt động tuần: ${totalActiveThisWeek} trên 7 ngày`}
                    aria-valuemin="0"
                    aria-valuemax="7"
                    aria-valuenow={totalActiveThisWeek}
                >
                    <span style={{ width: `${weeklyProgress}%` }} />
                </div>
                <div className="student-streak__week" aria-label="Hoạt động trong tuần">
                    {currentWeek.map((d, i) => {
                        const key = formatLocalYYYYMMDD(d);
                        const isActive = activeDays.has(key);
                        const isToday = key === todayStr;
                        return (
                            <span
                                key={key}
                                className={`${isActive ? 'is-active' : ''} ${isToday ? 'is-today' : ''}`}
                                aria-label={`${dayLabels[i]}: ${isActive ? 'đã hoạt động' : 'chưa hoạt động'}${isToday ? ', hôm nay' : ''}`}
                            >
                                <i>{isActive && <Check size={10} strokeWidth={3} />}</i>
                                <b>{dayLabels[i]}</b>
                            </span>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
