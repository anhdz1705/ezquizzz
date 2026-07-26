import { Flame } from 'lucide-react';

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

    return (
        <section className="student-streak">
            <div className="student-streak__info">
                <Flame size={20} className={streakCount > 0 ? 'student-streak__fire' : ''} />
                <div>
                    <strong>{streakCount > 0 ? `${streakCount} ngày liên tiếp` : 'Chưa có streak'}</strong>
                    <span>{totalActiveThisWeek}/7 ngày hoạt động trong tuần</span>
                </div>
            </div>
            <div className="student-streak__dots">
                {currentWeek.map((d, i) => {
                    const key = formatLocalYYYYMMDD(d);
                    const isActive = activeDays.has(key);
                    const isToday = key === todayStr;
                    return (
                        <div key={key} className={`student-streak__dot ${isActive ? 'is-active' : ''} ${isToday ? 'is-today' : ''}`}>
                            <div className="student-streak__icon-wrapper">
                                <Flame size={16} strokeWidth={isActive ? 2.5 : 2} />
                            </div>
                            <span>{dayLabels[i]}</span>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
