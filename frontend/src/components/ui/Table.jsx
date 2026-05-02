// src/components/ui/Table.jsx
// Responsive table — becomes card list on mobile.

export default function Table({ columns, data, loading, emptyMessage = 'No data found.' }) {
    if (loading) {
        return (
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                <div className="flex items-center justify-center py-16 gap-3 text-gray-400">
                    <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10"
                            stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Loading...
                </div>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="bg-gray-50 border-b border-gray-100">
                            {columns.map((col) => (
                                <th
                                    key={col.key}
                                    className={`px-5 py-3.5 text-xs font-semibold text-gray-600 uppercase tracking-wide ${col.align === 'right' ? 'text-right' :
                                        col.align === 'center' ? 'text-center' : 'text-left'
                                        }`}
                                    style={col.width ? { width: col.width } : {}}
                                >
                                    {col.label}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {data.length === 0 ? (
                            <tr>
                                <td colSpan={columns.length} className="px-5 py-12 text-center text-gray-400 text-sm">
                                    {emptyMessage}
                                </td>
                            </tr>
                        ) : (
                            data.map((row, i) => (
                                <tr key={row.id || i} className="hover:bg-gray-50 transition-colors">
                                    {columns.map((col) => (
                                        <td
                                            key={col.key}
                                            className={`px-5 py-3.5 ${col.align === 'right' ? 'text-right' :
                                                col.align === 'center' ? 'text-center' : ''
                                                }`}
                                        >
                                            {col.render ? col.render(row) : row[col.key]}
                                        </td>
                                    ))}
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-gray-100">
                {data.length === 0 ? (
                    <div className="py-12 text-center text-gray-400 text-sm">{emptyMessage}</div>
                ) : (
                    data.map((row, i) => (
                        <div key={row.id || i} className="p-4 hover:bg-gray-50">
                            {columns.filter(c => !c.mobileHidden).map((col) => (
                                <div key={col.key} className="flex items-start justify-between py-0.5">
                                    <span className="text-xs text-gray-500 font-medium w-24 flex-shrink-0">
                                        {col.label}
                                    </span>
                                    <span className="text-sm text-gray-800 text-right">
                                        {col.render ? col.render(row) : row[col.key]}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}