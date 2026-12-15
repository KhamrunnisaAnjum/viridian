import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Printer, RotateCcw } from "lucide-react";
import JsBarcode from "jsbarcode";
import { date } from "../../services/grievances";
import "../../styles/receipt.css";

export default function Receipt({ receipt, children, busy = false }) {
  const [note, set] = useState(""),
    [cycle, feed] = useState(0);
  const code = useRef();
  const { reference, id, title, category, status, created } = receipt;
  useLayoutEffect(() => {
    JsBarcode(code.current, reference, {
      format: "CODE128",
      width: 2,
      height: 130,
      displayValue: false,
      margin: 0,
      background: "transparent",
      lineColor: "#162921",
    });
  }, [reference, cycle]);
  return (
    <section className="ticket">
      <div className="press" aria-hidden="true">
        <i />
      </div>
      <div className="feed">
        <article className="slip" key={cycle}>
          <div className="stamp">
            <img src="/mark.svg" alt="" width="22" height="22" /> Viridian
          </div>
          <h1>Complaint saved</h1>
          <div className="tear" />
          <div className="slip-meta">
            <span>{category}</span>
            <span>{status}</span>
          </div>
          <p className="slip-title">{title}</p>
          <p>{date(created)}</p>
          <div className="tear" />
          <p>Reference ID</p>
          <strong>{reference}</strong>
          <svg ref={code} role="img" aria-label="Complaint reference barcode" />
          <p>Thank you for reporting</p>
        </article>
      </div>
      <div className="ticket-tools">
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(reference);
              set("Reference copied");
            } catch {
              set("Select the reference and copy it manually.");
            }
          }}
        >
          <Copy />
          Copy ID
        </button>
        <button onClick={() => window.print()}>
          <Printer />
          Print receipt
        </button>
        <button aria-label="Replay printing" onClick={() => feed((n) => n + 1)}>
          <RotateCcw />
        </button>
      </div>
      {note && <p role="status">{note}</p>}
      {children}
      {!busy && (
        <div className="ticket-links">
          <Link
            className="action action-primary"
            to={"/track?ref=" + encodeURIComponent(reference)}
          >
            Track complaint
          </Link>
          {id && <Link to={"/citizen/complaints/" + id}>View complaint</Link>}
          <Link to="/citizen/complaints">My complaints</Link>
          <Link to="/">Return home</Link>
        </div>
      )}
    </section>
  );
}
