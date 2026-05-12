// src/components/ui/StatusBadge.jsx

export function OrderStatusBadge({ status }) {
    const map = {
        'Pending':          'bg-yellow-100 text-yellow-800',
        'Confirmed':        'bg-blue-100 text-blue-800',
        'Preparing':        'bg-orange-100 text-orange-800',
        'Out for Delivery': 'bg-purple-100 text-purple-800',
        'Completed':        'bg-green-100 text-green-800',
        'Cancelled':        'bg-red-100 text-red-700',
    };
    return (
        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${map[status] || 'bg-gray-100 text-gray-600'}`}>
            {status}
        </span>
    );
}

export function PaymentBadge({ status }) {
    const map = {
        'Paid':    'bg-green-100 text-green-700',
        'Partial': 'bg-yellow-100 text-yellow-800',
        'Unpaid':  'bg-red-50 text-red-600',
    };
    return (
        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${map[status] || 'bg-gray-100 text-gray-600'}`}>
            {status}
        </span>
    );
}

export const STATUS_STEPS = ['Pending', 'Confirmed', 'Preparing', 'Out for Delivery', 'Completed'];

export function StatusTimeline({ currentStatus }) {
    if (currentStatus === 'Cancelled') {
        return (
            <div className="flex items-center gap-3 py-2">
                <span className="px-3 py-1.5 bg-red-100 text-red-700 rounded-full text-sm font-bold">
                    CANCELLED
                </span>
            </div>
        );
    }

    const currentIdx = STATUS_STEPS.indexOf(currentStatus);

    return (
        <div className="flex items-center gap-0 overflow-x-auto pb-1 hide-scrollbar">
            {STATUS_STEPS.map((step, i) => {
                const done    = i < currentIdx;
                const active  = i === currentIdx;
                const pending = i > currentIdx;
                return (
                    <div key={step} className="flex items-center flex-shrink-0">
                        <div className="flex flex-col items-center">
                            <div className={`
                                w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all
                                ${active  ? 'ring-2 ring-offset-2 ring-mitra-gold bg-mitra-gold text-mitra-brown' : ''}
                                ${done    ? 'bg-green-500 text-white' : ''}
                                ${pending ? 'bg-gray-200 text-gray-400' : ''}
                            `}>
                                {done ? (
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                        <path d="M5 13l4 4L19 7" />
                                    </svg>
                                ) : (i + 1)}
                            </div>
                            <p className="text-xs text-gray-500 mt-1.5 text-center whitespace-nowrap max-w-20 leading-tight">
                                {step}
                            </p>
                        </div>
                        {i < STATUS_STEPS.length - 1 && (
                            <div className={`h-0.5 w-8 sm:w-12 flex-shrink-0 mx-1 mb-5 transition-all ${done ? 'bg-green-400' : 'bg-gray-200'}`} />
                        )}
                    </div>
                );
            })}
        </div>
    );
}

export function DeliveryStatusBadge({ status }) {
    const map = {
        'Scheduled':       'bg-blue-100 text-blue-800',
        'Out for Delivery': 'bg-purple-100 text-purple-800',
        'Arrived':         'bg-yellow-100 text-yellow-800',
        'Received':        'bg-green-100 text-green-800',
        'Cancelled':       'bg-red-100 text-red-700',
    };
    return (
        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${map[status] || 'bg-gray-100 text-gray-600'}`}>
            {status}
        </span>
    );
}

export const DELIVERY_STATUS_STEPS = ['Scheduled', 'Out for Delivery', 'Arrived', 'Received'];

export function DeliveryTimeline({ currentStatus }) {
    if (currentStatus === 'Cancelled') {
        return (
            <div className="flex items-center gap-3 py-2">
                <span className="px-3 py-1.5 bg-red-100 text-red-700 rounded-full text-sm font-bold">CANCELLED</span>
            </div>
        );
    }

    const currentIdx = DELIVERY_STATUS_STEPS.indexOf(currentStatus);
    const ICONS = { Scheduled:'📅', 'Out for Delivery':'🚚', Arrived:'📍', Received:'✅' };

    return (
        <div className="flex items-center gap-0 overflow-x-auto pb-1 hide-scrollbar">
            {DELIVERY_STATUS_STEPS.map((step, i) => {
                const done   = i < currentIdx;
                const active = i === currentIdx;
                return (
                    <div key={step} className="flex items-center flex-shrink-0">
                        <div className="flex flex-col items-center">
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-all
                                ${active ? 'ring-2 ring-offset-2 ring-mitra-gold bg-mitra-gold text-mitra-brown' : ''}
                                ${done   ? 'bg-green-500 text-white' : ''}
                                ${!active && !done ? 'bg-gray-200 text-gray-400' : ''}`}>
                                {done ? '✓' : ICONS[step]}
                            </div>
                            <p className="text-xs text-gray-500 mt-1.5 text-center whitespace-nowrap max-w-20 leading-tight">
                                {step}
                            </p>
                        </div>
                        {i < DELIVERY_STATUS_STEPS.length - 1 && (
                            <div className={`h-0.5 w-6 sm:w-10 flex-shrink-0 mx-1 mb-5 ${done ? 'bg-green-400' : 'bg-gray-200'}`} />
                        )}
                    </div>
                );
            })}
        </div>
    );
}

// Add to existing StatusBadge.jsx

export function ProcurementStatusBadge({ status }) {
    const map = {
        'Draft':     'bg-gray-100 text-gray-600',
        'Submitted': 'bg-blue-100 text-blue-800',
        'Confirmed': 'bg-indigo-100 text-indigo-800',
        'Shipped':   'bg-purple-100 text-purple-800',
        'Received':  'bg-green-100 text-green-800',
        'Cancelled': 'bg-red-100 text-red-700',
    };
    return (
        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${map[status] || 'bg-gray-100 text-gray-600'}`}>
            {status}
        </span>
    );
}

export const PROCUREMENT_STATUS_STEPS = ['Draft', 'Submitted', 'Confirmed', 'Shipped', 'Received'];

export function ProcurementTimeline({ currentStatus }) {
    if (currentStatus === 'Cancelled') {
        return (
            <div className="flex items-center gap-3 py-2">
                <span className="px-3 py-1.5 bg-red-100 text-red-700 rounded-full text-sm font-bold">
                    CANCELLED
                </span>
            </div>
        );
    }

    const currentIdx = PROCUREMENT_STATUS_STEPS.indexOf(currentStatus);
    const ICONS = { Draft:'✏️', Submitted:'📤', Confirmed:'✅', Shipped:'🚚', Received:'📦' };

    return (
        <div className="flex items-center gap-0 overflow-x-auto pb-1 hide-scrollbar">
            {PROCUREMENT_STATUS_STEPS.map((step, i) => {
                const done   = i < currentIdx;
                const active = i === currentIdx;
                return (
                    <div key={step} className="flex items-center flex-shrink-0">
                        <div className="flex flex-col items-center">
                            <div className={`
                                w-9 h-9 rounded-full flex items-center justify-center text-sm
                                transition-all font-bold
                                ${active  ? 'ring-2 ring-offset-2 ring-mitra-gold bg-mitra-gold text-mitra-brown' : ''}
                                ${done    ? 'bg-green-500 text-white' : ''}
                                ${!active && !done ? 'bg-gray-200 text-gray-400' : ''}
                            `}>
                                {done ? '✓' : ICONS[step]}
                            </div>
                            <p className="text-xs text-gray-500 mt-1.5 text-center whitespace-nowrap max-w-16 leading-tight">
                                {step}
                            </p>
                        </div>
                        {i < PROCUREMENT_STATUS_STEPS.length - 1 && (
                            <div className={`h-0.5 w-8 sm:w-12 flex-shrink-0 mx-1 mb-5 ${done ? 'bg-green-400' : 'bg-gray-200'}`} />
                        )}
                    </div>
                );
            })}
        </div>
    );
}