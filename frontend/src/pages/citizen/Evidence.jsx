import { Intelligence } from "../staff/Intelligence";
import { useEffect, useRef, useState } from "react";
import { Camera, FileText, UploadCloud, X, RotateCw } from "lucide-react";
import { categories } from "../../data/demo";
import { limits, isDemo, operation, message } from "../../services/grievances";
import { useAuth } from "../../context/AuthContext";
import { ErrorText } from "./Fields";

const types = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};
async function valid(file) {
  const type = types[file.name.split(".").pop().toLowerCase()];
  if (!type || (file.type && type !== file.type)) return false;
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const magic = String.fromCharCode(...b);
  if (type === "application/pdf") return magic.startsWith("%PDF-");
  if (type === "image/png")
    return b[0] === 137 && magic.slice(1, 8) === "PNG\r\n\x1a\n";
  if (type === "image/webp")
    return magic.startsWith("RIFF") && magic.slice(8) === "WEBP";
  return b[0] === 255 && b[1] === 216 && b[2] === 255;
}
function Preview({ item }) {
  const { session } = useAuth();
  const [srcURL, show] = useState("");
  useEffect(() => {
    if (!item.remoteId) return;
    const c = new AbortController();
    let href;
    operation(
      session,
      "download",
      { id: item.reportId, remoteId: item.remoteId },
      { signal: c.signal },
    )
      .then((blob) => {
        if (!c.signal.aborted) {
          href = URL.createObjectURL(blob);
          show(href);
        }
      })
      .catch(() => show("failed"));
    return () => {
      c.abort();
      if (href) URL.revokeObjectURL(href);
    };
  }, [item, session]);
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!item.file || !node) return;
    const src = URL.createObjectURL(item.file);
    node.src = src;
    return () => URL.revokeObjectURL(src);
  }, [item.file]);
  if (item.remoteId)
    return srcURL === "failed" ? (
      <span>Unavailable</span>
    ) : srcURL ? (
      <a
        href={srcURL}
        download={item.name}
        aria-label={"Download " + item.name}
      >
        {item.type.startsWith("image/") ? (
          <img src={srcURL} alt={item.name} width="68" height="54" />
        ) : (
          <FileText />
        )}
      </a>
    ) : (
      <span>Loading…</span>
    );
  if (item.name.toLowerCase().endsWith(".pdf"))
    return <FileText aria-hidden="true" />;
  return (
    <img alt={item.name} ref={ref} src={item.url} width="68" height="54" />
  );
}
export function FileList({ files, replace, remove, retry }) {
  return (
    <ul className="file-list">
      {files.map((item, i) => (
        <li key={item.id}>
          <Preview item={item} />
          <div>
            <strong>{item.name}</strong>
            <small>
              {(item.size / 1024).toFixed(1)} KB{" "}
              {item.error && " · Upload failed"}
            </small>
            {item.progress != null && (
              <progress max="100" value={item.progress} />
            )}
          </div>
          {remove && (
            <>
              {item.error && (
                <button type="button" onClick={() => retry(i)}>
                  Retry
                </button>
              )}
              <button
                type="button"
                aria-label={"Replace " + item.name}
                onClick={() => replace(i)}
              >
                <RotateCw size={18} />
              </button>
              <button
                type="button"
                aria-label={"Remove " + item.name}
                onClick={() => remove(i)}
              >
                <X size={20} />
              </button>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
export function Suggestions({ suggestions, apply }) {
  if (!suggestions) return null;
  return (
    <section>
      <h2>AI suggestions</h2>
      <dl className="cw-facts">
        {Object.entries({
          Issue: suggestions.issue,
          Category: suggestions.category,
          Severity: suggestions.severity,
          Priority: suggestions.priority,
          Department: suggestions.department,
        }).map(
          ([k, v]) =>
            v && (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ),
        )}
      </dl>
      {apply && categories.includes(suggestions.category) && (
        <button
          type="button"
          className="cw-link"
          onClick={() => apply(suggestions.category)}
        >
          Use {suggestions.category}
        </button>
      )}
    </section>
  );
}
export default function Evidence({ choices, form, change, setBusy }) {
  const { session } = useAuth();
  const browse = useRef(null),
    camera = useRef(null),
    replacing = useRef(null);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const { files } = form;
  const demo = isDemo(session);

  const pending = useRef(false);
  async function process(task) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      pending.current = false;
    }
  }
  function upload(items) {
    change({ files: items, suggestions: null });
  }
  function add(list, index) {
    const incoming = Array.from(list);
    if (!incoming.length) return;
    process(async () => {
      if (
        files.length + incoming.length - (index == null ? 0 : 1) >
        limits.count
      )
        return setError("Choose up to " + limits.count + " files.");
      if (
        index != null &&
        files[index]?.remoteId &&
        files.filter((f) => f.remoteId).length >= limits.count
      )
        return setError(
          "At the file limit, remove one attachment and save before replacing another. The original has been kept.",
        );
      const next = files.slice();
      for (const file of incoming) {
        if (file.size > limits.mb * 1024 * 1024)
          return setError(file.name + " exceeds " + limits.mb + " MB.");
        if (!(await valid(file)))
          return setError("Choose a valid JPG, PNG, WEBP or PDF file.");
        const item = {
          replaces:
            index == null
              ? undefined
              : (next[index]?.remoteId ?? next[index]?.replaces),
          id: crypto.randomUUID(),
          file,
          name: file.name,
          size: file.size,
        };
        if (index == null) next.push(item);
        else next[index] = item;
      }
      await upload(next);
    });
  }
  function choose(index) {
    replacing.current = index;
    browse.current.multiple = index == null;
    browse.current.click();
  }
  return (
    <div className="cw-fields">
      <div>
        <h2>Upload evidence</h2>
        <p>
          Photos or documents can help explain the issue. This step is optional.
        </p>
      </div>
      <div
        className={"drop-zone" + (drag ? " dragging" : "")}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          add(e.dataTransfer.files);
        }}
      >
        <UploadCloud size={34} aria-hidden="true" />
        <strong>
          Drop files here or{" "}
          <button
            type="button"
            className="cw-link"
            onClick={() => choose(null)}
          >
            browse files
          </button>
        </strong>
        <p>
          JPG, JPEG, PNG, WEBP or PDF · {limits.count} files, up to {limits.mb}{" "}
          MB each
        </p>
        <input
          hidden
          type="file"
          multiple
          ref={browse}
          accept=".jpg,.jpeg,.png,.webp,.pdf"
          onChange={(e) => {
            add(e.target.files, replacing.current);
            e.target.value = "";
          }}
        />
        <input
          hidden
          type="file"
          capture="environment"
          accept="image/jpeg,image/png,image/webp"
          ref={camera}
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          className="cw-light"
          onClick={() => camera.current.click()}
        >
          <Camera size={18} />
          Take a photo
        </button>
      </div>
      <ErrorText text={error} />
      {!!files.length && (
        <FileList
          files={files}
          remove={(i) =>
            change({
              files: files.filter((_, j) => i !== j),
              suggestions: null,
            })
          }
          replace={choose}
          retry={() => process(() => upload(files))}
        />
      )}
      <p className="cw-note">
        Keep faces, phone numbers and personal documents out of your evidence.{" "}
        {demo ? "Demo files stay in this browser. Use sample files only." : ""}
      </p>
      <Intelligence
        mode="classify"
        input={{ title: form.title, description: form.description }}
        apply={(category) => {
          if (choices.some((c) => c.name === category)) change({ category });
          else setError("Choose an active category manually.");
        }}
      />
    </div>
  );
}
