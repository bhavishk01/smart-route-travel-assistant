import { useEffect, useMemo, useState } from 'react';
import { GoogleMap, Marker, Polyline, InfoWindow, useJsApiLoader } from '@react-google-maps/api';

const libraries = ['geometry'];
const DAY_COLORS = ['#0d2b22', '#c2410c', '#1d4ed8', '#7e22ce', '#be123c', '#0f766e'];
const DEFAULT_COLOR = '#0d2b22';
const STAY_COLOR = '#d97706';
const mapContainerStyle = { width: '100%', height: '460px' };
const mapOptions = { streetViewControl: false, mapTypeControl: false };
const squarePath = 'M -7,-7 L 7,-7 L 7,7 L -7,7 z';

function circleIcon(fillColor, scale) {
    return {
        path: window.google.maps.SymbolPath.CIRCLE,
        scale,
        fillColor,
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 2,
    };
}

function TripMap({ route, places, stays, dayPlan, activeCategory, selectedPlaceId, onSelectPlace }) {
    const { isLoaded, loadError } = useJsApiLoader({
        googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_JS_KEY,
        libraries,
    });

    const [map, setMap] = useState(null);
    const [selectedStayId, setSelectedStayId] = useState(null);

    const path = useMemo(() => {
        if (!isLoaded || !route || !route.polyline) return [];
        return window.google.maps.geometry.encoding
            .decodePath(route.polyline)
            .map((point) => ({ lat: point.lat(), lng: point.lng() }));
    }, [isLoaded, route]);

    const dayByPlaceId = useMemo(() => {
        const lookup = {};
        (dayPlan || []).forEach((group) => {
            group.places.forEach((place) => {
                lookup[place.placeId] = group.day;
            });
        });
        return lookup;
    }, [dayPlan]);

    const numberedPlaces = useMemo(
        () => places.map((place, index) => ({ ...place, number: index + 1 })),
        [places]
    );

    const visiblePlaces = numberedPlaces.filter(
        (place) => !activeCategory || activeCategory === 'All' || place.category === activeCategory
    );

    const initialCenter = useMemo(() => (path.length ? path[Math.floor(path.length / 2)] : { lat: 12.9, lng: 77.5 }), [path]);

    useEffect(() => {
        if (!map || path.length === 0) return;
        const bounds = new window.google.maps.LatLngBounds();
        path.forEach((point) => bounds.extend(point));
        places.forEach((place) => bounds.extend({ lat: place.latitude, lng: place.longitude }));
        stays.forEach((stay) => bounds.extend({ lat: stay.latitude, lng: stay.longitude }));
        map.fitBounds(bounds, 48);
    }, [map, path, places, stays]);

    useEffect(() => {
        if (!map || !selectedPlaceId) return;
        const target = numberedPlaces.find((place) => place.placeId === selectedPlaceId);
        if (!target) return;
        map.panTo({ lat: target.latitude, lng: target.longitude });
        if (map.getZoom() < 11) map.setZoom(11);
    }, [map, selectedPlaceId, numberedPlaces]);

    if (loadError) {
        return (
            <div className="p-space-xl text-center text-error">
                The map could not load. Check the Maps JavaScript API key and its allowed referrer.
            </div>
        );
    }

    if (!isLoaded || path.length === 0) {
        return <div className="p-space-xl text-center text-on-surface-variant">Loading map...</div>;
    }

    const selectedPlace = numberedPlaces.find((place) => place.placeId === selectedPlaceId);
    const selectedStay = stays.find((stay) => stay.stayId === selectedStayId);
    const days = [...new Set(Object.values(dayByPlaceId))].sort((a, b) => a - b);

    return (
        <div>
            <GoogleMap
                mapContainerStyle={mapContainerStyle}
                center={initialCenter}
                zoom={8}
                options={mapOptions}
                onLoad={setMap}
                onUnmount={() => setMap(null)}
            >
                <Polyline path={path} options={{ strokeColor: '#0d2b22', strokeWeight: 5, strokeOpacity: 0.85 }} />

                <Marker
                    position={path[0]}
                    title="Start"
                    icon={circleIcon('#16a34a', 14)}
                    label={{ text: 'A', color: '#ffffff', fontWeight: '700' }}
                    zIndex={50}
                />
                <Marker
                    position={path[path.length - 1]}
                    title="Destination"
                    icon={circleIcon('#dc2626', 14)}
                    label={{ text: 'B', color: '#ffffff', fontWeight: '700' }}
                    zIndex={50}
                />

                {visiblePlaces.map((place) => {
                    const day = dayByPlaceId[place.placeId];
                    const color = day ? DAY_COLORS[(day - 1) % DAY_COLORS.length] : DEFAULT_COLOR;
                    const isSelected = place.placeId === selectedPlaceId;
                    return (
                        <Marker
                            key={place.placeId}
                            position={{ lat: place.latitude, lng: place.longitude }}
                            title={place.name}
                            icon={circleIcon(color, isSelected ? 17 : 12)}
                            label={{ text: String(place.number), color: '#ffffff', fontSize: '12px', fontWeight: '700' }}
                            zIndex={isSelected ? 100 : 10}
                            onClick={() => {
                                setSelectedStayId(null);
                                onSelectPlace(place.placeId);
                            }}
                        />
                    );
                })}

                {stays.map((stay) => (
                    <Marker
                        key={stay.stayId}
                        position={{ lat: stay.latitude, lng: stay.longitude }}
                        title={stay.name}
                        icon={{ path: squarePath, fillColor: STAY_COLOR, fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 2, scale: 1 }}
                        onClick={() => {
                            onSelectPlace(null);
                            setSelectedStayId(stay.stayId);
                        }}
                    />
                ))}

                {selectedPlace && (
                    <InfoWindow
                        position={{ lat: selectedPlace.latitude, lng: selectedPlace.longitude }}
                        onCloseClick={() => onSelectPlace(null)}
                    >
                        <div style={{ maxWidth: '220px' }}>
                            <strong>{selectedPlace.number}. {selectedPlace.name}</strong>
                            <p style={{ margin: '4px 0 0', fontSize: '12px' }}>{selectedPlace.category}</p>
                            <p style={{ margin: '2px 0 0', fontSize: '12px' }}>
                                Adds {selectedPlace.detourKm} km ({selectedPlace.detourPercent}%) to your trip
                            </p>
                            {dayByPlaceId[selectedPlace.placeId] && (
                                <p style={{ margin: '2px 0 0', fontSize: '12px' }}>Day {dayByPlaceId[selectedPlace.placeId]}</p>
                            )}
                        </div>
                    </InfoWindow>
                )}

                {selectedStay && (
                    <InfoWindow
                        position={{ lat: selectedStay.latitude, lng: selectedStay.longitude }}
                        onCloseClick={() => setSelectedStayId(null)}
                    >
                        <div style={{ maxWidth: '220px' }}>
                            <strong>{selectedStay.name}</strong>
                            <p style={{ margin: '4px 0 0', fontSize: '12px' }}>{selectedStay.type}</p>
                            <p style={{ margin: '2px 0 0', fontSize: '12px' }}>₹{selectedStay.pricePerNight} per night</p>
                        </div>
                    </InfoWindow>
                )}
            </GoogleMap>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-space-md py-space-sm text-xs text-on-surface-variant">
                <span className="flex items-center gap-1.5">
                    <span style={{ background: '#16a34a' }} className="inline-block w-3 h-3 rounded-full"></span>Start
                </span>
                <span className="flex items-center gap-1.5">
                    <span style={{ background: '#dc2626' }} className="inline-block w-3 h-3 rounded-full"></span>Destination
                </span>
                {days.length === 0 && (
                    <span className="flex items-center gap-1.5">
                        <span style={{ background: DEFAULT_COLOR }} className="inline-block w-3 h-3 rounded-full"></span>Recommended place
                    </span>
                )}
                {days.map((day) => (
                    <span key={day} className="flex items-center gap-1.5">
                        <span style={{ background: DAY_COLORS[(day - 1) % DAY_COLORS.length] }} className="inline-block w-3 h-3 rounded-full"></span>
                        Day {day}
                    </span>
                ))}
                {stays.length > 0 && (
                    <span className="flex items-center gap-1.5">
                        <span style={{ background: STAY_COLOR }} className="inline-block w-3 h-3"></span>Stay
                    </span>
                )}
            </div>
        </div>
    );
}

export default TripMap;