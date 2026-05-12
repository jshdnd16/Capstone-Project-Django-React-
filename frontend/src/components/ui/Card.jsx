// src/components/ui/Card.jsx

export default function Card({ children, className = '', padding = true }) {
    return (
        <div className={`bg-white rounded-xl border border-gray-100 shadow-sm ${padding ? 'p-5' : 'overflow-hidden'} ${className}`}>
            {children}
        </div>
    );
}

export function CardHeader({ children, dark = false }) {
    return (
        <div className={`px-5 py-4 border-b border-gray-100 ${dark ? 'bg-mitra-brown' : 'bg-gray-50'}`}>
            {typeof children === 'string' ? (
                <h3 className={`font-bold text-sm ${dark ? 'text-white' : 'text-gray-700'}`}>{children}</h3>
            ) : children}
        </div>
    );
}