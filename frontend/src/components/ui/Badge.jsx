// src/components/ui/Badge.jsx

export default function Badge({ children, color = 'gray' }) {
    const colors = {
        green: 'bg-green-100 text-green-700',
        red: 'bg-red-100 text-red-700',
        yellow: 'bg-yellow-100 text-yellow-800',
        blue: 'bg-blue-100 text-blue-700',
        purple: 'bg-purple-100 text-purple-700',
        orange: 'bg-orange-100 text-orange-700',
        gray: 'bg-gray-100 text-gray-600',
        gold: 'bg-mitra-gold text-mitra-brown',
    };
    return (
        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${colors[color] || colors.gray}`}>
            {children}
        </span>
    );
}