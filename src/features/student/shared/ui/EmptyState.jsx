import { Inbox } from 'lucide-react';

export default function EmptyState({ icon: Icon = Inbox, title, description, action }) {
    return (
        <div className="student-empty">
            <Icon size={28} />
            <strong>{title}</strong>
            <span>{description}</span>
            {action}
        </div>
    );
}
