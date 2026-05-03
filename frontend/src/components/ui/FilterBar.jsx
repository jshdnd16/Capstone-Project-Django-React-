// src/components/ui/FilterBar.jsx
// Compact single-row filter bar used across all list pages.
// Renders: [Search input] [Select dropdowns...] [Clear button]
// Stays in one row on all screen sizes using flex + min-width tricks.

export default function FilterBar({ search, onSearchChange, filters = [], onClear, searchPlaceholder = 'Search...' }) {
    // Determine if any filter is active (to show the Clear button)
    const hasActive = search || filters.some(f => f.value);

    return (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-3 py-2.5">
            <div className="flex items-center gap-2 flex-nowrap overflow-x-auto hide-scrollbar">

                {/* ── Search input ── */}
                <div className="relative flex-shrink-0" style={{ minWidth: '160px', maxWidth: '240px', flex: '1 1 160px' }}>
                    {/* Search icon */}
                    <svg
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none flex-shrink-0"
                        fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
                    >
                        <path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder={searchPlaceholder}
                        className="w-full border border-gray-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-gray-700 placeholder-gray-400 bg-gray-50 focus:bg-white focus:outline-none focus:border-mitra-gold focus:ring-2 focus:ring-mitra-gold/20 transition-all leading-normal"
                    />
                </div>

                {/* ── Divider ── */}
                {filters.length > 0 && (
                    <div className="w-px h-5 bg-gray-200 flex-shrink-0" />
                )}

                {/* ── Dropdown filters ── */}
                {filters.map((filter, i) => (
                    <div key={i} className="flex-shrink-0" style={{ minWidth: '110px', maxWidth: '180px' }}>
                        <FilterSelect
                            value={filter.value}
                            onChange={filter.onChange}
                            options={filter.options}
                            placeholder={filter.placeholder}
                        />
                    </div>
                ))}

                {/* ── Clear button — only shown when something is active ── */}
                {hasActive && (
                    <>
                        <div className="w-px h-5 bg-gray-200 flex-shrink-0" />
                        <button
                            onClick={onClear}
                            className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors whitespace-nowrap"
                            title="Clear all filters"
                        >
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path d="M6 18L18 6M6 6l12 12" />
                            </svg>
                            Clear
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}

// ── Compact select dropdown ────────────────────────────────

function FilterSelect({ value, onChange, options, placeholder }) {
    return (
        <div className="relative w-full">
            <select
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="
                    w-full border border-gray-200 rounded-lg
                    pl-2.5 pr-7 py-1.5
                    text-xs text-gray-700 bg-gray-50
                    focus:bg-white focus:outline-none focus:border-mitra-gold focus:ring-2 focus:ring-mitra-gold/20
                    transition-all leading-normal
                    appearance-none -webkit-appearance-none
                "
                style={{
                    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='%236B7280' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
                    backgroundRepeat: 'no-repeat',
                    backgroundPosition: 'right 0.5rem center',
                }}
            >
                <option value="">{placeholder}</option>
                {options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                        {opt.label}
                    </option>
                ))}
            </select>
        </div>
    );
}