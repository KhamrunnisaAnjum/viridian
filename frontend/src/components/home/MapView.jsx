import { useState, useEffect, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Tooltip,
  ScaleControl,
  useMapEvents,
} from "react-leaflet";
import { divIcon } from "leaflet";
import { Scan } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { town } from "../../data/demo";

function Points({ matches, selected, pick, preview, reset }) {
  const reduced = useReducedMotion();
  const map = useMapEvents({
    click: () => pick(null),
    keydown: (e) => {
      if (e.originalEvent.key === "Escape") pick(null);
    },
  });
  const icons = useMemo(
    () =>
      matches.map((issue, index) =>
        [false, true].map((active) =>
          divIcon({
            className: "street-marker" + (active ? " highlighted" : ""),
            iconSize: [36, 42],
            iconAnchor: [18, 40],
            tooltipAnchor: [0, -38],
            html: '<span aria-hidden="true">' + (index + 1) + "</span>",
          }),
        ),
      ),
    [matches],
  );
  useEffect(() => {
    map.stop();
    if (selected) {
      map.setView(selected.position, Math.max(15, map.getZoom()), {
        animate: !reduced,
        duration: 0.42,
        easeLinearity: 0.3,
      });
    } else if (matches.length) {
      map.fitBounds(
        matches.map((i) => i.position),
        {
          paddingTopLeft: [54, 54],
          paddingBottomRight: [40, 44],
          maxZoom: 16,
          animate: false,
        },
      );
    }
  }, [matches, selected, map, reduced, reset]);
  return matches.map((issue, index) => {
    const active = selected === issue || (!selected && preview === issue);
    return (
      <Marker
        key={issue.id}
        position={issue.position}
        icon={icons[index][Number(active)]}
        zIndexOffset={active ? 1000 : 0}
        title={index + 1 + ". " + issue.title + " · " + issue.area}
        eventHandlers={{
          click: () => pick(issue),
          keydown: ({ originalEvent: event }) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            event.stopPropagation();
            if (!event.repeat) pick(issue);
          },
        }}
      >
        {selected === issue && (
          <Tooltip permanent direction="top" className="street-label">
            {issue.title}
          </Tooltip>
        )}
      </Marker>
    );
  });
}
export default function MapView(props) {
  const [failed, set] = useState(false);
  const [reset, fit] = useState(0);
  return (
    <div className="relative isolate street-view">
      <MapContainer
        center={town.center}
        zoom={props.selected ? 15 : town.zoom}
        scrollWheelZoom={false}
        className="h-full"
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          eventHandlers={{ tileerror: () => set(true) }}
        />
        <ScaleControl imperial={false} />
        <Points {...props} reset={reset} />
      </MapContainer>
      <button
        className="fit-issues"
        aria-label="Fit all matching reports on map"
        title="Fit all matching reports on map"
        disabled={!props.matches.length}
        onClick={() => {
          props.pick(null);
          fit((n) => n + 1);
        }}
      >
        <Scan size={20} />
      </button>
      {failed && (
        <span className="absolute top-2 right-2 bg-white p-2 text-xs z-[1000]">
          Map incomplete. Use the issue list.
        </span>
      )}
    </div>
  );
}
