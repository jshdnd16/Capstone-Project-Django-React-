// src/components/charts/ChartCard.jsx
// Consistent wrapper for all charts: title, loading, empty states.

export default function ChartCard({ title, subtitle, children, loading, className = '' }) {
    return (
        <div className={`bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden ${className}`}>
            <div className="px-5 py-4 border-b border-gray-100">
                <h3 className="font-bold text-gray-700 text-sm">{title}</h3>
                {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
            </div>
            <div className="p-4">
                {loading ? (
                    <div className="flex items-center justify-center h-52">
                        <div className="flex items-center gap-2 text-gray-400">
                            <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10"
                                    stroke="currentColor" strokeWidth="4" fill="none" />
                                <path className="opacity-75" fill="currentColor"
                                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            Loading chart...
                        </div>
                    </div>
                ) : children}
            </div>
        </div>
    );
}