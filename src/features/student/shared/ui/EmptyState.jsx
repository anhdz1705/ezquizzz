import { Inbox } from 'lucide-react';

export default function EmptyState({ icon = Inbox, title, description, action }) {
    const Icon = icon;
    return (
        <div className="student-empty">
            <Icon size={28} />
            <strong>{title}</strong>
            <span>{description}</span>
            {action}
        </div>
    );
}
