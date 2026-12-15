import { useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { Link } from "react-router-dom";

function Extent({ points }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(points, { padding:[28,28], maxZoom:15, animate:false });
  }, [map, points]);
  return null;
}

export default function ReportMap({ rows, citizen }) {
  const pins = rows.filter(({ location:l }) => l && [l.lat,l.lng].every((n,i) =>
    n != null && String(n).trim() && Number.isFinite(+n) && Math.abs(+n) <= (i ? 180 : 90)
  ));
  const points = pins.map(({location:l}) => [+l.lat,+l.lng]);
  if (!pins.length) return <p>No coordinates in this selection.</p>;
  return (
    <section aria-label="Complaint locations">
      <h3>Mapped complaints · {pins.length} of {rows.length}</h3>
      <MapContainer className="cw-map" center={points[0]} zoom={12} scrollWheelZoom={false}>
        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
        <Extent points={points}/>
        {pins.map((row,i) => (
          <CircleMarker key={row.id} center={points[i]} radius={9}
            pathOptions={{color:"white",fillColor:"#11594a",fillOpacity:1,weight:2}}>
            <Popup>
              <Link to={citizen ? "/citizen/complaints/"+row.id : "?view=queue&case="+row.id}>
                {row.title} · {row.status}
              </Link>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </section>
  );
}
