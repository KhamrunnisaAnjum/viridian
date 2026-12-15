import { useState, useEffect, useRef } from "react";
import { Action } from "../../components/desk/Controls";
import { available, request } from "../../services/extensions";
import { limits } from "../../services/grievances";
import { Camera } from "lucide-react";
function Photo({ item, stage, saved, existing }) {
  const [file, set] = useState(),
    [progress, update] = useState(null),
    [error, fail] = useState(""),
    [sent, mark] = useState(false);
  const photo = useRef(),
    flight = useRef(),
    prior = useRef(existing?.id);
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    photo.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => () => flight.current?.abort(), []);
  async function upload() {
    if (flight.current || !file) return;
    const c = (flight.current = new AbortController());
    update(0);
    fail("");
    try {
      const result = await request(
        "workPhoto",
        { id: item.id, stage, file, replaceId: prior.current },
        { signal: c.signal, progress: update },
      );
      if (!c.signal.aborted) {
        if (!result?.id) throw Error();
        prior.current = result.id;
        saved(result);
        mark(true);
      }
    } catch {
      fail("Upload failed. Keep this photo and retry.");
    } finally {
      flight.current = null;
      update(null);
    }
  }
  return (
    <section>
      <h3>
        <Camera size={16} /> {stage === "before" ? "Before work" : "After work"}
      </h3>
      <label>
        {file || existing ? "Replace photo" : "Take or choose a photo"}
        <input
          disabled={progress != null}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          onChange={(e) => {
            const next = e.target.files[0];
            e.target.value = "";
            if (!next) return;
            if (
              !/^image\/(jpeg|png|webp)$/.test(next.type) ||
              !next.size ||
              next.size > limits.mb * 1048576
            ) {
              fail("Choose a JPG, PNG or WebP within " + limits.mb + " MB.");
              return;
            }
            set(next);
            mark(false);
            fail("");
            saved(null);
          }}
        />
      </label>
      {file && (
        <>
          <img
            ref={photo}
            alt={stage + " preview"}
            onError={() => {
              fail("Photo cannot be opened. Choose another.");
              set(null);
            }}
          />
          {sent ? (
            <p>Photo uploaded</p>
          ) : (
            <button
              disabled={progress != null || !available("workPhoto")}
              onClick={upload}
            >
              {error ? "Retry upload" : "Upload photo"}
            </button>
          )}
        </>
      )}
      {!available("workPhoto") && <small>Upload service unavailable</small>}
      {progress != null && (
        <progress value={progress} max="100" aria-label="Upload progress" />
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
export default function Task({ item, done }) {
  const [photos, set] = useState(() =>
    Object.fromEntries((item.files || []).map((x) => [x.stage, x])),
  );
  if (["Pending verification", "Complete"].includes(item.status))
    return (
      <p>
        {item.status} · {item.note}
      </p>
    );
  const can = (op) =>
    item.permissions?.includes(op) ? "" : "Action unavailable for this task.";
  return (
    <>
      {item.status === "Returned" && (
        <p role="alert">Corrections requested · {item.reason}</p>
      )}
      {item.permissions?.includes("start") && (
        <Action op="start" title="Start work" record={item} done={done} />
      )}
      {["before", "after"].map((stage) => (
        <Photo
          key={stage}
          stage={stage}
          item={item}
          existing={photos[stage]}
          saved={(value) => set((old) => ({ ...old, [stage]: value }))}
        />
      ))}
      <Action
        op="progress"
        title="Save progress"
        record={item}
        fields={[["note", "Progress note", "area"]]}
        blocked={can("progress")}
        done={done}
      />
      <Action
        op="complete"
        title="Submit for verification"
        record={item}
        fields={[["note", "Completion note", "area"]]}
        blocked={
          can("complete") ||
          (!photos.before || !photos.after
            ? "Upload both photographs first."
            : "")
        }
        done={done}
      >
        <input type="hidden" name="before" value={photos.before?.id || ""} />
        <input type="hidden" name="after" value={photos.after?.id || ""} />
      </Action>
    </>
  );
}
