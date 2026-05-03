// src/components/ui/ActiveStatusTabs.jsx
// Reusable Active / Inactive / All tabs — used in Materials, Clients, etc.

export default function ActiveStatusTabs({ value, onChange, counts = {} }) {
    const tabs = [
        { value: 'active', label: 'Active', color: 'green' },
        { value: 'inactive', label: 'Inactive', color: 'red' },
        // { value: 'all', label: 'All', color: 'gray' },
    ];

    return (
        <div className="flex gap-2 flex-wrap">
            {tabs.map(tab => (
                <button
                    key={tab.value}
                    onClick={() => onChange(tab.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${value === tab.value
                        ? 'bg-mitra-gold text-mitra-brown'
                        : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                        }`}
                >
                    {tab.label}
                    {counts[tab.value] != null && (
                        <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs ${value === tab.value ? 'bg-mitra-brown/20' : 'bg-gray-100'
                            }`}>
                            {counts[tab.value]}
                        </span>
                    )}
                </button>
            ))}
        </div>
    );
}