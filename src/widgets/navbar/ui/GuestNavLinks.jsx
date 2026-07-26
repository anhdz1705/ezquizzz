import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { guestLinks, toolLinks } from '../lib/links';

/** Cụm link công khai + dropdown Công cụ trên desktop (JSX giữ nguyên từ Navbar cũ). */
export default function GuestNavLinks({ isActive, toolsActive, onNavigate }) {
    const [toolsOpen, setToolsOpen] = useState(false);

    return (
        <>
            {guestLinks.map((link) => {
                if (link.type === 'tools') {
                    return (
                        <div
                            key="tools"
                            className="nav-tools"
                            onMouseEnter={() => setToolsOpen(true)}
                            onMouseLeave={() => setToolsOpen(false)}
                            style={{ position: 'relative' }}
                        >
                            <button
                                type="button"
                                className={`nav-guest-link nav-tools-button ${toolsActive ? 'is-active' : ''}`}
                                onClick={() => setToolsOpen((open) => !open)}
                                aria-expanded={toolsOpen}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 6,
                                    padding: '8px 18px',
                                    border: 0,
                                    background: 'transparent',
                                    fontSize: 14,
                                    fontWeight: 600,
                                    color: toolsActive ? '#3E65FE' : '#4a4a68',
                                    cursor: 'pointer',
                                    fontFamily: "'Inter', sans-serif",
                                }}
                            >
                                {link.label}
                                <ChevronDown size={15} strokeWidth={2.4} />
                            </button>
                            {toolsOpen && (
                                <div className="nav-tools-menu">
                                    {toolLinks.map((tool) => {
                                        const Icon = tool.icon;
                                        const item = (
                                            <>
                                                <span className="nav-tools-menu__icon"><Icon size={17} /></span>
                                                <span>
                                                    <strong>{tool.label}</strong>
                                                    <small>{tool.description}</small>
                                                </span>
                                                {tool.disabled && <em>Sắp có</em>}
                                            </>
                                        );

                                        return tool.disabled ? (
                                            <span key={tool.label} className="nav-tools-menu__item is-disabled">
                                                {item}
                                            </span>
                                        ) : (
                                            <Link
                                                key={tool.href}
                                                to={tool.href}
                                                className={`nav-tools-menu__item ${isActive(tool.href) ? 'is-active' : ''}`}
                                                onClick={() => {
                                                    setToolsOpen(false);
                                                    onNavigate();
                                                }}
                                            >
                                                {item}
                                            </Link>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                }

                const isRoute = link.href.startsWith('/');
                const Tag = isRoute ? Link : 'a';
                const linkProps = isRoute ? { to: link.href } : { href: link.href };
                return (
                    <Tag key={link.href} {...linkProps} className={`nav-guest-link ${isRoute && isActive(link.href) ? 'is-active' : ''}`} style={{
                        padding: '8px 18px',
                        fontSize: 14,
                        fontWeight: 600,
                        textDecoration: 'none',
                        color: isRoute && isActive(link.href) ? '#3E65FE' : '#4a4a68',
                    }}>
                        {link.label}
                    </Tag>
                );
            })}
        </>
    );
}
