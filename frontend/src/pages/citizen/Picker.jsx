import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";
import { divIcon } from "leaflet";
const pin = divIcon({
  className: "report-pin",
  iconSize: [28, 28],
  iconAnchor: [14, 31],
});
function Position({ point, onPick }) {
  const map = useMapEvents({ click: (e) => onPick?.(e.latlng) });
  const [lat, lng] = point || [];
  useEffect(() => {
    if (lat != null)
      map.setView([lat, lng], Math.max(15, map.getZoom()), { animate: false });
  }, [lat, lng, map]);
  return point ? (
    <Marker
      position={point}
      icon={pin}
      draggable={!!onPick}
      title="Selected issue location"
      eventHandlers={{ dragend: (e) => onPick?.(e.target.getLatLng()) }}
    />
  ) : null;
}
export default function Picker({ point, onPick }) {
  const [tiles, setTiles] = useState({loaded: false, failed: false});
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 3500);
    return () => window.clearTimeout(timer);
  }, []);
  const offline = !tiles.loaded && (tiles.failed || slow);
  return (
    <div className="cw-map-fallback">
      <MapContainer
        className={"cw-map" + (offline ? " cw-map-offline" : "")}
        center={point || [22, 79]}
        zoom={point ? 15 : 4}
        scrollWheelZoom={false}
        zoomControl={!!onPick}
        dragging={!!onPick}
        doubleClickZoom={!!onPick}
        touchZoom={!!onPick}
        keyboard={!!onPick}
      >
        <TileLayer
          eventHandlers={{
            loading: () => setTiles({loaded: false, failed: false}),
            tileerror: () => setTiles(state => ({...state, failed: true})),
            tileload: () => setTiles(state => ({...state, loaded: true})),
          }}
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <Position point={point} onPick={onPick} />
      </MapContainer>
      {offline && (
        <small role="status">
          Street tiles could not load. {point ? "Your pin is retained." : ""}{" "}
          {onPick ? "Use the address fields or your current location." : "The saved address is shown below."}
        </small>
      )}
    </div>
  );
}
