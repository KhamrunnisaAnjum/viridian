import Receipt from "./Receipt";
import { createOnce } from "../../services/submit";
import { drafts } from "../../services/drafts";
import { Intelligence } from "../staff/Intelligence";
import { formatLocation, matchCategory } from "../../services/contracts";
import { Transfers } from "./Transfers";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  Link,
  useBlocker,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { ArrowRight, ArrowLeft, Check, Bookmark, Pencil } from "lucide-react";
import { Category } from "../../context/Category";
import { useAuth } from "../../context/AuthContext";
import { categories } from "../../data/demo";
import {
  isDemo,
  message,
  operation,
  validRef,
} from "../../services/grievances";
import { Details, ErrorText, useLoad } from "./Fields";
import Evidence, { FileList, Suggestions } from "./Evidence";
import Location, { coords, address, LocationMap } from "./Location";

const steps = ["Issue details", "Evidence", "Location", "Review"];
function validate(data, step, choices) {
  const errors = {};
  if (step === 0) {
    if (!choices.some((c) => c.name === data.category))
      errors.category = "Select an issue category.";
    if (!data.title.trim()) errors.title = "Enter an issue title.";
    if (!data.description.trim()) errors.description = "Describe the issue.";
  }
  if (step === 1 && data.files.some((item) => item.error))
    errors.files = "Retry or remove the failed uploads.";
  if (step === 2) {
    const location = data.location,
      point = coords(location);
    if ((location.lat || location.lng) && !point)
      errors.lat =
        "Enter both coordinates within latitude ±90 and longitude ±180.";
    if (
      !point &&
      !(data.reference && location.street?.trim()) &&
      !(
        location.city?.trim() &&
        location.state?.trim() &&
        (location.street?.trim() || location.landmark?.trim())
      )
    )
      errors.location =
        "Select a point, or enter a state, city and street address or landmark.";
    if (formatLocation(location).length > 255)
      errors.location = "Use an address of at most 255 characters.";
    if (location.pin && !/^\d{6}$/.test(location.pin.trim()))
      errors.pin = "Enter a six-digit PIN code or leave it blank.";
  }
  return errors;
}
function Progress({ step, go }) {
  return (
    <ol className="cw-progress" aria-label="Report progress">
      {steps.map((name, i) => (
        <li
          key={name}
          aria-current={step === i ? "step" : undefined}
          className={step >= i ? "reached" : ""}
        >
          <button type="button" disabled={i >= step} onClick={() => go(i)}>
            <span>{step > i ? <Check size={19} /> : i + 1}</span>
            {name}
          </button>
        </li>
      ))}
    </ol>
  );
}
function Review({ data, go }) {
  return (
    <div className="cw-review">
      {steps.slice(0, 3).map((name, i) => (
        <section key={name}>
          <div className="cw-row">
            <h2>{name}</h2>
            <button
              type="button"
              aria-label={"Edit " + name}
              className="cw-link"
              onClick={() => go(i)}
            >
              <Pencil size={16} /> Edit
            </button>
          </div>
          {i === 0 ? (
            <>
              <p>{data.category}</p>
              <strong>{data.title}</strong>
              <p className="multiline">{data.description}</p>
            </>
          ) : i === 1 ? (
            <>
              {data.files.length ? (
                <FileList files={data.files} />
              ) : (
                <p>No evidence attached.</p>
              )}
              <Suggestions suggestions={data.suggestions} />
            </>
          ) : (
            <>
              <p>{address(data.location)}</p>
              {coords(data.location) ? (
                <>
                  <p>{coords(data.location).join(", ")}</p>
                  <LocationMap location={data.location} />
                </>
              ) : (
                <p>Manual address · No map pin selected.</p>
              )}
            </>
          )}
        </section>
      ))}
    </div>
  );
}
// The categories API requires a token. Reconcile the public choices after login.
const publicChoices = ["Roads", "Water", "Electricity", "Sanitation", "Drainage", "Streetlights", "Other"]
  .map(name => ({ name }));

export function StartReport({ pending, setPending }) {
  return <ReportForm guest choices={publicChoices} pending={pending} setPending={setPending} />;
}

function ReportForm({ initial, choices, guest = false, pending, setPending }) {
  const { session } = useAuth();
  const { category, choose } = useContext(Category);
  const [data, setData] = useState(
    () =>
      initial || {
        id: crypto.randomUUID(),
        category: matchCategory(pending?.category || category, choices)?.name || "",
        title: pending?.title || "",
        description: pending?.description || "",
        files: [],
        location: {},
      },
  );
  const [saved, saveResult] = useState(null);
  const editing = !!initial?.reference;
  const demo = isDemo(session);
  const [step, setStep] = useState(
    initial?.draft ? Math.min(initial.step || 0, 2) : pending && !guest && data.category ? 1 : 0,
  );
  const [errors, setErrors] = useState({});
  useEffect(() => {
    if (pending && !guest) setPending(null);
  }, [pending, guest, setPending]);
  const [dirty, setDirty] = useState(Boolean(pending)),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const [agree, setAgree] = useState(false);
  const locked = useRef(false),
    leaving = useRef(false),
    form = useRef(null);
  const navigate = useNavigate();
  const blocker = useBlocker(() =>
    saved ? busy : !leaving.current && (dirty || busy),
  );
  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (e) => {
      if (!leaving.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);
  function change(patch) {
    if ("category" in patch && demo) choose(patch.category);
    setData((old) => ({
      ...old,
      ...patch,
      ...("title" in patch || "description" in patch
        ? { suggestions: null }
        : {}),
    }));
    setDirty(true);
    setAgree(false);
    setNotice("");
    setErrors((old) =>
      Object.keys(old).length
        ? validate({ ...data, ...patch }, step, choices)
        : old,
    );
  }
  function go(index) {
    setStep(index);
    setErrors({});
    setNotice("");
    setAgree(false);
    window.scrollTo({ top: 0, behavior: "instant" });
    requestAnimationFrame(() => form.current?.focus({ preventScroll: true }));
  }
  function check(i) {
    const issues = validate(data, i, choices);
    if (!Object.keys(issues).length) return true;
    if (i !== step) go(i);
    setErrors(issues);
    requestAnimationFrame(() =>
      form.current
        ?.querySelector('[aria-invalid="true"],[role="alert"]')
        ?.scrollIntoView({ block: "center" }),
    );
    return false;
  }
  async function act(save) {
    if (locked.current || busy || leaving.current) return;
    if (guest) {
      if (!check(0)) return;
      const { category, title, description } = data;
      leaving.current = true;
      setPending({ category, title, description });
      navigate("/signin?next=%2Freport");
      return;
    }
    if (
      save &&
      !data.draft &&
      !window.confirm(
        "Save the text, location and files on this device? Use only a private browser.",
      )
    )
      return;
    setNotice("");
    if (!save && !check(step)) return;
    if (!save && step === 3) {
      for (let i = 0; i < 3; i++) if (!check(i)) return;
      if (!agree) {
        setErrors({ agree: "Confirm that your report is accurate." });
        return;
      }
    }
    locked.current = true;
    setBusy(true);
    try {
      const payload = {
        ...data,
        step,
        title: data.title.trim(),
        description: data.description.trim(),
      };
      if (save) {
        const result = await drafts(session, "save", payload);
        setData((old) => ({
          ...old,
          id: result.id,
          draft: true,
          version: result.version,
        }));
        setDirty(false);
        setNotice(
          demo
            ? "Demo draft saved in this browser for this tab."
            : "Draft saved in this browser only.",
        );
      } else if (step < 3) {
        go(step + 1);
      } else {
        const input = {
          ...payload,
          categoryId: matchCategory(data.category, choices)?.id,
          declared: true,
        };
        const item = editing
          ? await operation(session, "edit", input)
          : await createOnce(session, input);
        if (
          !item?.reference ||
          !validRef(item.reference) ||
          !item.created ||
          !item.status
        )
          throw Error();
        leaving.current = true;
        if (data.draft && !editing)
          await drafts(session, "delete", data).catch(() =>
            window.alert(
              "Complaint saved. Could not clear the local draft. Do not submit it again.",
            ),
          );
        setDirty(false);
        choose("");
        if (
          !demo &&
          (data.files.some((f) => !f.remoteId) ||
            item.files.some(
              (f) => !data.files.some((x) => x.remoteId === f.id),
            ))
        ) {
          saveResult(item);
          return;
        }
        navigate(
          editing
            ? "/citizen/complaints/" + encodeURIComponent(item.id)
            : "/report/success",
          {
            replace: true,
            state: {
              receipt: {
                owner: session.id,
                id: item.id,
                title: item.title,
                category: item.category,
                reference: item.reference,
                created: item.created,
                status: item.status,
                demo,
              },
            },
          },
        );
      }
    } catch (e) {
      if (!editing && !save && step === 3 && (!e.status || e.status >= 500)) {
        leaving.current = true;
        navigate("/citizen/complaints", {
          replace: true,
          state: { uncertain: true },
        });
        return;
      }
      if (e.status === 409 && editing) {
        leaving.current = true;
        navigate("/citizen/complaints/" + data.id, {
          replace: true,
          state: { conflict: message(e) },
        });
        return;
      }
      setErrors({ ...e.fields, request: message(e) });
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  if (saved)
    return (
      <Transfers
        item={saved}
        local={data.files}
        onBusy={setBusy}
        blocker={blocker}
      />
    );
  return (
    <>
      <h1>
        {editing ? "Edit your " : "Report an "}
        <em>issue</em>
      </h1>
      <form
        ref={form}
        tabIndex={-1}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          act(false);
        }}
      >
        <fieldset disabled={busy}>
          <Progress step={step} go={go} />
          {guest && <p className="cw-note">Start with the issue details. Sign in or create a citizen account next to add evidence and submit. Keep this tab open.</p>}
          <div className="cw-step" key={step}>
            {step === 0 ? (
              <Details
                choices={choices}
                form={data}
                change={change}
                errors={errors}
              />
            ) : step === 1 ? (
              <Evidence
                choices={choices}
                form={data}
                change={change}
                setBusy={setBusy}
              />
            ) : step === 2 ? (
              <Location form={data} change={change} errors={errors} />
            ) : (
              <>
                <Review data={data} go={go} />
                <Intelligence
                  mode="duplicates"
                  input={{
                    title: data.title,
                    description: data.description,
                    category: data.category,
                    location: data.location,
                  }}
                />

                <label className="cw-agree">
                  <input
                    type="checkbox"
                    checked={agree}
                    onChange={(e) => {
                      setAgree(e.target.checked);
                      setErrors({});
                    }}
                  />
                  I confirm that the information in this report is accurate to
                  the best of my knowledge.
                </label>
                <ErrorText text={errors.agree} />
              </>
            )}
          </div>
          <ErrorText text={errors.files || errors.request} />
          <div className="cw-buttons">
            {step > 0 && (
              <button
                type="button"
                className="cw-light"
                onClick={() => go(step - 1)}
              >
                <ArrowLeft />
                Back
              </button>
            )}
            {!guest && !editing && (
              <button
                type="button"
                className="cw-save"
                onClick={() => act(true)}
              >
                <Bookmark />
                Save draft on this device
              </button>
            )}
            <button className="action action-primary" type="submit">
              {guest ? "Sign in to continue" : step < 3
                ? "Continue"
                : editing
                  ? "Save changes"
                  : "Submit complaint"}
              <ArrowRight />
            </button>
          </div>
        </fieldset>
        <p role="status" className="cw-note">
          {busy ? "Working…" : notice}
        </p>
      </form>
      <div className="cw-bottom">
        {demo && <span>Local demo · Use sample data only</span>}
        {!guest && <Link to="/citizen/complaints">My complaints</Link>}
      </div>
      {blocker.state === "blocked" && (
        <LeavePrompt blocker={blocker} busy={busy} />
      )}
    </>
  );
}
function LeavePrompt({ blocker, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} className="cw-dialog" onCancel={() => blocker.reset()}>
      <h2>{busy ? "Request in progress" : "Leave without saving?"}</h2>
      <p>
        {busy
          ? "Please wait for the request to finish."
          : "Changes since your last save will be lost."}
      </p>
      <div className="cw-row">
        <button
          className="action action-primary"
          onClick={() => blocker.reset()}
        >
          Stay
        </button>
        {!busy && (
          <button className="cw-light" onClick={() => blocker.proceed()}>
            Leave
          </button>
        )}
      </div>
    </dialog>
  );
}
export function Report({ pending, setPending }) {
  const [params] = useSearchParams();
  const id = params.get("draft") || params.get("edit");
  const { session } = useAuth();
  const load = useCallback(
    () =>
      params.get("draft")
        ? drafts(session, "get", { id })
        : operation(session, "get", { id }),
    [session, id, params],
  );
  const loadCategories = useCallback(
    (signal) =>
      isDemo(session)
        ? Promise.resolve(categories.map((name) => ({ name })))
        : operation(session, "categories", {}, { signal }),
    [session],
  );
  const { data: choices, error, loading } = useLoad(loadCategories);
  if (loading) return <p role="status">Loading categories…</p>;
  if (error || !choices?.length)
    return (
      <p role="alert">
        {error || "No active categories available."}{" "}
        <button onClick={() => location.reload()}>Retry</button>
      </p>
    );
  if (!id) return <ReportForm choices={choices} pending={pending} setPending={setPending} />;
  return (
    <Resume choices={choices} load={load} editing={!!params.get("edit")} />
  );
}
function Resume({ load, editing, choices }) {
  const { loading, data, error } = useLoad(load);
  if (loading) return <p role="status">Loading report…</p>;
  if (error || !data?.permissions?.includes(editing ? "edit" : "resume"))
    return (
      <>
        <ErrorText text={error || "This report cannot be edited."} />
        <Link to="/citizen/complaints">My complaints</Link>
      </>
    );
  return <ReportForm choices={choices} initial={data} />;
}
export function Success({ receipt }) {
  const { session } = useAuth();
  return receipt && receipt.owner === session.id ? (
    <Receipt receipt={receipt} />
  ) : (
    <Link to="/citizen/complaints">View my complaints</Link>
  );
}
