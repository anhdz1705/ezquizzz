import { Loader2 } from 'lucide-react';

export default function TeacherState({ icon: Icon = Loader2, title, description, tone = 'neutral', spinning = false }) {
    return (
        <div className={`teacher-state teacher-state--${tone}`}>
            <Icon size={28} className={spinning ? 'teacher-spin' : ''} />
            <strong>{title}</strong>
            {description && <span>{description}</span>}
        </div>
    );
}
