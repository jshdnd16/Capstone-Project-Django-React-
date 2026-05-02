// src/components/ui/ExpandableText.jsx
// Shows truncated text with a "see more" inline toggle.

import { useState } from 'react';

export default function ExpandableText({ text, maxLength = 80, className = '' }) {
    const [expanded, setExpanded] = useState(false);

    if (!text) return <span className="text-gray-400">—</span>;
    if (text.length <= maxLength) return <span className={className}>{text}</span>;

    return (
        <span className={className}>
            {expanded ? text : `${text.slice(0, maxLength)}…`}
            <button
                onClick={() => setExpanded(e => !e)}
                className="ml-1 text-mitra-gold hover:text-mitra-gold-dark text-xs font-semibold underline decoration-dotted underline-offset-2 transition-colors flex-shrink-0"
            >
                {expanded ? 'see less' : 'see more'}
            </button>
        </span>
    );
}