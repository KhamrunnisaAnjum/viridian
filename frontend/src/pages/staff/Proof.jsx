import { useState, useEffect } from "react";
import { useResource, State } from "../../components/desk/Controls";
export default function Proof({ file, item }) {
  const [open, toggle] = useState(false);
  const resource = useResource(open ? "evidence" : null, {
    id: item.id,
    fileId: file.id,
  });
  const [url, set] = useState();
  useEffect(() => {
    if (!(resource.data instanceof Blob)) return;
    const src = URL.createObjectURL(resource.data);
    set(src);
    return () => URL.revokeObjectURL(src);
  }, [resource.data]);
  return (
    <figure>
      <button type="button" aria-expanded={open} onClick={() => toggle(!open)}>
        {file.stage} {file.name}
      </button>
      {open && (
        <>
          <State source={resource} label="Private evidence" />
          {resource.data && url && (
            <>
              {resource.data.type?.startsWith("image/") && (
                <img src={url} alt={file.name} />
              )}
              <a href={url} download={file.name}>
                Download evidence
              </a>
            </>
          )}
        </>
      )}
    </figure>
  );
}
