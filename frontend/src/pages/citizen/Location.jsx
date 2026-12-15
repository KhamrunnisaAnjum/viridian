import { useRef, useState, useEffect, lazy, Suspense } from "react";
import { LocateFixed, Search } from "lucide-react";
import { geocode } from "../../services/grievances";
import { Field, ErrorText } from "./Fields";

const Picker = lazy(() => import("./Picker"));
export function coords(location) {
  const { lat, lng } = location;
  if (
    !lat?.trim() ||
    !lng?.trim() ||
    Math.abs(+lat) > 90 ||
    Math.abs(+lng) > 180 ||
    !Number.isFinite(+lat) ||
    !Number.isFinite(+lng)
  )
    return null;
  return [+lat, +lng];
}
export function LocationMap({ location, onPick }) {
  return (
    <Suspense fallback={<div className="cw-map">Loading map…</div>}>
      <Picker point={coords(location)} onPick={onPick} />
    </Suspense>
  );
}
export function address(loc) {
  return [loc.street, loc.landmark, loc.ward, loc.city, loc.state, loc.pin]
    .filter(Boolean)
    .join(", ");
}
const fields = {
  state: "State",
  city: "City or town",
  ward: "Ward (optional)",
  pin: "PIN code (optional)",
  street: "Street address",
  landmark: "Nearby landmark",
  lat: "Latitude",
  lng: "Longitude",
};
export default function Location({ form, change, errors }) {
  const [query, setQuery] = useState(""),
    [results, setResults] = useState([]),
    [note, setNote] = useState("");
  const pending = useRef(null);
  function cancel() {
    pending.current?.abort();
    pending.current = null;
  }
  useEffect(() => cancel, []);
  function update(patch) {
    cancel();
    setNote("");
    setResults([]);
    const moved = ["city", "state", "street", "pin", "landmark"].some(
      key => key in patch && form.location[key]?.trim() && patch[key] !== form.location[key]
    );
    if (moved && !("lat" in patch) && coords(form.location)) {
      patch = { ...patch, lat:"", lng:"" };
      setNote("Address changed. Select a new pin if needed.");
    }
    change({ location: { ...form.location, ...patch } });
  }
  function pick({ lat, lng }, extra = {}) {
    update({
      ...extra,
      lat: Number(lat).toFixed(6),
      lng: Number(lng).toFixed(6),
    });
  }
  function locate() {
    cancel();
    if (!navigator.geolocation)
      return setNote("Location is unavailable. Enter the address manually.");
    const request = (pending.current = new AbortController());
    setNote("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!request.signal.aborted)
          pick({ lat: coords.latitude, lng: coords.longitude });
      },
      (e) => {
        if (!request.signal.aborted)
          setNote(
            (e.code === 1
              ? "Location permission denied."
              : "Location unavailable.") +
              " Select a point or enter your address below.",
          );
      },
      { timeout: 10000 },
    );
  }
  function selectAddress(result) {
    const a = result.address || {};
    pick(
      { lat: result.lat, lng: result.lon },
      {
        state: a.state || "",
        city:
          a.city || a.town || a.village || a.municipality || a.county || "",
        street:
          [a.house_number, a.road].filter(Boolean).join(" ") ||
          result.name ||
          result.display_name.slice(0, 255),
        landmark: "",
        pin: /^\d{6}$/.test(a.postcode) ? a.postcode : "",
      },
    );
    setNote("Pin placed. Check that it matches the issue location.");
  }
  async function search() {
    cancel();
    setResults([]);
    const text = query.trim();
    if (!text) return setNote("Enter an address to search.");
    const request = (pending.current = new AbortController());
    setNote("Searching…");
    try {
      const matches = await geocode(text, request.signal);
      if (request.signal.aborted) return;
      const valid = (Array.isArray(matches) ? matches : []).filter(
        (match) =>
          typeof match?.display_name === "string" &&
          coords({
            lat: String(match.lat ?? ""),
            lng: String(match.lon ?? ""),
          }),
      );

      setResults(valid);
      setNote(
        valid.length
          ? "Select an address below."
          : "No matches. Enter your address manually.",
      );
    } catch {
      if (!request.signal.aborted)
        setNote("Search unavailable. Enter your address manually.");
    }
  }
  return (
    <div className="cw-fields">
      <div className="cw-row">
        <h2>Issue location</h2>
        <button className="cw-light" type="button" onClick={locate}>
          <LocateFixed size={18} />
          Use my current location
        </button>
      </div>
      {import.meta.env.VITE_GEOCODER_URL ? (
        <div className="cw-row">
          <input
            type="search"
            aria-label="Search address"
            placeholder="Public landmark, town, state"
            value={query}
            onChange={(e) => {
              cancel();
              setQuery(e.target.value);
              setResults([]);
              setNote("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                search();
              }
            }}
          />
          <button type="button" onClick={search} className="cw-light">
            <Search size={18} />
            Find on map
          </button>
        </div>
      ) : (
        <p className="cw-note">
          Address lookup is not configured. Enter a state, city and street or
          landmark, use your current location, or select a pin if the map loads.
        </p>
      )}
      {import.meta.env.VITE_GEOCODER_URL && <p className="cw-note">
        Find on map sends your search to the location provider. Use public places only.
        {" "}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
      </p>}
      {note && <p role="status">{note}</p>}
      {results.map((r) => (
        <button
          type="button"
          className="cw-link"
          key={r.place_id}
          onClick={() => selectAddress(r)}
        >
          {r.display_name}
        </button>
      ))}
      <LocationMap location={form.location} onPick={pick} />
      {!!coords(form.location) && (
        <div className="cw-row">
          <p className="cw-note">
            Pin selected: {form.location.lat}, {form.location.lng}
          </p>
          <button
            className="cw-light"
            type="button"
            onClick={() => update({ lat: "", lng: "" })}
          >
            Clear pin
          </button>
        </div>
      )}
      <ErrorText text={errors.location} />
      <div className="cw-grid">
        {Object.entries(fields).map(([name, label]) => (
          <Field
            key={name}
            form={form.location}
            errors={errors}
            change={update}
            name={name}
            label={label}
            inputMode={name === "pin" ? "numeric" : undefined}
            maxLength={name === "street" ? 255 : 160}
          />
        ))}
      </div>
      <p className="cw-note">
        Check that the address matches the pin. OpenStreetMap provides the
        street map.
      </p>
    </div>
  );
}
