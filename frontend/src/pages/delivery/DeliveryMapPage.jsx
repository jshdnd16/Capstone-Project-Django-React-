// src/pages/delivery/DeliveryMapPage.jsx
// Live GPS tracking using Leaflet + OpenStreetMap (free, no API key needed).
//
// TWO MODES:
// - Driver view: browser shares GPS → sends to server every 30s → shows own position
// - Office view: polls server for driver position every 30s → shows truck on map

import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import { DeliveryStatusBadge } from '../../components/ui/StatusBadge';

// ── Fix Leaflet default marker icons (known Vite/Webpack issue) ──
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
    iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Custom colored icons
const makeIcon = (color) => new L.Icon({
    iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize:   [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
});

const TRUCK_ICON  = makeIcon('blue');
const DEST_ICON   = makeIcon('red');
const ARRIVE_ICON = makeIcon('green');

// Default center: Quezon Province, Philippines
const DEFAULT_CENTER = [13.9756, 121.5604];

export default function DeliveryMapPage() {
    const { id }    = useParams();
    const user      = useAuthStore(s => s.user);
    const mapRef    = useRef(null);

    const { data: delivery, refetch } = useQuery({
        queryKey: ['delivery', id],
        queryFn: () => api.get(`/deliveries/${id}/`).then(r => r.data),
    });

    const isDriver      = user?.role_name === 'Driver' && delivery?.driver === user?.id;
    const hasDestination = delivery?.destination_latitude && delivery?.destination_longitude;

    // ── Current location state ────────────────────────────
    const [locationData, setLocationData] = useState(null);
    const [watching, setWatching]         = useState(false);
    const [watchId, setWatchId]           = useState(null);
    const [lastSent, setLastSent]         = useState(null);
    const [distance, setDistance]         = useState(null);
    const [arrived, setArrived]           = useState(false);

    // ── Office view: poll server location every 30s ───────
    useEffect(() => {
        if (isDriver || !delivery) return;

        const poll = async () => {
            try {
                const res = await api.get(`/deliveries/${id}/location/get/`);
                setLocationData(res.data);
                if (res.data.has_arrived) setArrived(true);
            } catch {
                // Silently fail — driver may not have started yet
            }
        };
        poll();
        const interval = setInterval(poll, 30_000);
        return () => clearInterval(interval);
    }, [id, isDriver, delivery]);

    // ── Driver view: share GPS to server ─────────────────
    const startTracking = () => {
        if (!navigator.geolocation) {
            toast.error('Geolocation is not supported on this device.');
            return;
        }

        const id = navigator.geolocation.watchPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;

                setLocationData(prev => ({
                    ...prev,
                    current_position: { latitude, longitude, updated_at: new Date() },
                }));

                // Send to server every 30 seconds (throttle)
                const now = Date.now();
                if (!lastSent || now - lastSent > 29_000) {
                    setLastSent(now);
                    try {
                        const res = await api.post(`/deliveries/${id}/location/`, {
                            latitude, longitude
                        });
                        setDistance(res.data.distance_meters);
                        if (res.data.arrived_now) {
                            setArrived(true);
                            toast.success('🎯 Arrived at destination! Status auto-updated.');
                            refetch();
                        }
                    } catch {
                        // Network error — keep trying
                    }
                }
            },
            (err) => {
                console.error('GPS error:', err);
                toast.error('GPS error. Please allow location access.');
            },
            { enableHighAccuracy: true, maximumAge: 10_000 }
        );

        setWatchId(id);
        setWatching(true);
        toast.success('Location sharing started.');
    };

    const stopTracking = () => {
        if (watchId !== null) {
            navigator.geolocation.clearWatch(watchId);
            setWatchId(null);
        }
        setWatching(false);
        toast('Location sharing stopped.');
    };

    useEffect(() => {
        return () => {
            if (watchId !== null) navigator.geolocation.clearWatch(watchId);
        };
    }, [watchId]);

    // ── Map center / positions ────────────────────────────
    const destPos = hasDestination
        ? [parseFloat(delivery.destination_latitude), parseFloat(delivery.destination_longitude)]
        : null;

    const currentPos = locationData?.current_position?.latitude
        ? [locationData.current_position.latitude, locationData.current_position.longitude]
        : null;

    const mapCenter = currentPos || destPos || DEFAULT_CENTER;

    // ── Distance helper ───────────────────────────────────
    const distanceLabel = (meters) => {
        if (meters == null) return null;
        if (meters < 1000)  return `${meters}m`;
        return `${(meters / 1000).toFixed(1)}km`;
    };

    if (!delivery) return (
        <div className="flex items-center justify-center py-24">
            <p className="text-gray-400 text-sm">Loading delivery...</p>
        </div>
    );

    return (
        <div className="space-y-4 max-w-5xl">

            {/* Header */}
            <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2 text-xs text-gray-400">
                    <Link to="/deliveries" className="hover:text-mitra-gold">Deliveries</Link>
                    <span>›</span>
                    <Link to={`/deliveries/${id}`} className="hover:text-mitra-gold">{delivery.delivery_number}</Link>
                    <span>›</span>
                    <span className="text-gray-600">Live Map</span>
                </div>
                <DeliveryStatusBadge status={delivery.status} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

                {/* ── Map ── */}
                <div className="lg:col-span-2">
                    {arrived && (
                        <div className="mb-3 flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
                            <span className="text-green-600 text-xl">🎯</span>
                            <p className="font-bold text-green-800 text-sm">
                                {delivery.driver_name} has arrived at the destination!
                            </p>
                        </div>
                    )}

                    <div className="rounded-2xl overflow-hidden border border-gray-200 shadow-sm" style={{ height: '480px' }}>
                        <MapContainer
                            center={mapCenter}
                            zoom={13}
                            ref={mapRef}
                            style={{ height: '100%', width: '100%' }}
                        >
                            {/* OpenStreetMap tiles — free, no API key */}
                            <TileLayer
                                attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />

                            {/* Destination marker */}
                            {destPos && (
                                <>
                                    <Marker
                                        position={destPos}
                                        icon={delivery.has_arrived ? ARRIVE_ICON : DEST_ICON}
                                    >
                                        <Popup>
                                            <div className="text-sm font-semibold">
                                                📍 Destination<br />
                                                <span className="font-normal text-gray-600">{delivery.end_location}</span>
                                            </div>
                                        </Popup>
                                    </Marker>
                                    {/* 500m arrival radius */}
                                    <Circle
                                        center={destPos}
                                        radius={500}
                                        pathOptions={{ color: '#22c55e', fillColor: '#22c55e', fillOpacity: 0.08, weight: 1.5, dashArray: '6 4' }}
                                    />
                                </>
                            )}

                            {/* Driver (truck) marker */}
                            {currentPos && (
                                <Marker position={currentPos} icon={TRUCK_ICON}>
                                    <Popup>
                                        <div className="text-sm font-semibold">
                                            🚚 {delivery.driver_name}<br />
                                            <span className="font-normal text-gray-600">
                                                {delivery.status}
                                                {distance != null ? ` · ${distanceLabel(distance)} away` : ''}
                                            </span><br />
                                            <span className="text-xs text-gray-400">
                                                Updated: {locationData?.current_position?.updated_at
                                                    ? new Date(locationData.current_position.updated_at).toLocaleTimeString()
                                                    : '—'}
                                            </span>
                                        </div>
                                    </Popup>
                                </Marker>
                            )}

                            {/* Route line between truck and destination */}
                            {currentPos && destPos && (
                                <Polyline
                                    positions={[currentPos, destPos]}
                                    pathOptions={{ color: '#F5C518', weight: 3, dashArray: '10 6', opacity: 0.8 }}
                                />
                            )}
                        </MapContainer>
                    </div>

                    {/* Map legend */}
                    <div className="flex items-center gap-5 mt-2 px-2">
                        <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <span className="w-3 h-3 rounded-full bg-blue-500 block" />
                            Driver
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <span className="w-3 h-3 rounded-full bg-red-500 block" />
                            Destination
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <span className="w-3 h-3 rounded-full bg-green-500 opacity-30 border border-green-500 block" />
                            500m arrival zone
                        </div>
                    </div>
                </div>

                {/* ── Side panel ── */}
                <div className="space-y-4">

                    {/* Driver controls */}
                    {isDriver && delivery.status === 'Out for Delivery' && (
                        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                            <p className="font-bold text-gray-700 text-sm mb-3 uppercase tracking-wide">
                                📍 Location Sharing
                            </p>
                            {watching ? (
                                <>
                                    <div className="flex items-center gap-2 mb-3">
                                        <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />
                                        <p className="text-sm font-semibold text-green-700">Sharing live location</p>
                                    </div>
                                    {distance != null && (
                                        <p className="text-xs text-gray-500 mb-3">
                                            Distance to destination: <strong className="text-gray-800">{distanceLabel(distance)}</strong>
                                            {distance <= 500 && <span className="text-green-600 ml-1">🎯 Near!</span>}
                                        </p>
                                    )}
                                    <button onClick={stopTracking}
                                        className="w-full py-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold text-sm rounded-xl transition-colors">
                                        Stop Sharing
                                    </button>
                                </>
                            ) : (
                                <>
                                    <p className="text-xs text-gray-500 mb-3">
                                        Share your GPS location with the office so they can track the delivery in real time.
                                    </p>
                                    <button onClick={startTracking}
                                        className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm rounded-xl transition-colors">
                                        Start Sharing Location
                                    </button>
                                </>
                            )}
                        </div>
                    )}

                    {/* Office view info */}
                    {!isDriver && (
                        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                            <p className="font-bold text-gray-700 text-sm mb-3 uppercase tracking-wide">Tracking Info</p>
                            <div className="space-y-2 text-sm">
                                <div className="flex items-center justify-between">
                                    <span className="text-gray-500">Driver</span>
                                    <span className="font-semibold">{delivery.driver_name}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-gray-500">Status</span>
                                    <DeliveryStatusBadge status={delivery.status} />
                                </div>
                                {currentPos ? (
                                    <>
                                        <div className="flex items-center justify-between">
                                            <span className="text-gray-500">Last Update</span>
                                            <span className="text-xs text-gray-600">
                                                {locationData?.current_position?.updated_at
                                                    ? new Date(locationData.current_position.updated_at).toLocaleTimeString()
                                                    : '—'}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-gray-500">Distance</span>
                                            <span className="font-semibold">
                                                {distanceLabel(distance) || '—'}
                                            </span>
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-xs text-gray-400 mt-2">
                                        Waiting for driver to share location...
                                        <br/>Auto-refreshes every 30 seconds.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Destination info */}
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                        <p className="font-bold text-gray-700 text-sm mb-3 uppercase tracking-wide">Destination</p>
                        <p className="text-sm font-semibold text-gray-800">{delivery.end_location}</p>
                        {hasDestination && (
                            <p className="text-xs text-gray-400 font-mono mt-1">
                                {delivery.destination_latitude},
                                {delivery.destination_longitude}
                            </p>
                        )}
                        {delivery.route_notes && (
                            <p className="text-xs text-gray-500 mt-2">{delivery.route_notes}</p>
                        )}
                    </div>

                    <Link to={`/deliveries/${id}`}
                        className="block text-center py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 font-semibold text-sm rounded-xl transition-colors">
                        ← Back to Delivery
                    </Link>
                </div>
            </div>
        </div>
    );
}