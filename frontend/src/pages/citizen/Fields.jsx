import { useState, useEffect } from "react";
import {
  ChevronDown,
  Construction,
  Trash2,
  Droplets,
  Lightbulb,
  Waves,
  Building2,
  Trees,
  Ellipsis,
} from "lucide-react";
import { categories } from "../../data/demo";
import { message } from "../../services/grievances";

export function useLoad(load) {
  const [result, set] = useState({ loading: true });
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;const controller=new AbortController();
    set({ loading: true });
    load(controller.signal)
      .then((data) => {
        if (active) set({ data });
      })
      .catch((error) => {
        if (active) set({ error: message(error) });
      });
    return () => {
      active = false;controller.abort();
    };
  }, [load, attempt]);
  return { ...result, reload: () => retry((n) => n + 1) };
}
export function ErrorText({ text, id }) {
  return text ? (
    <span id={id} className="cw-error" role="alert">
      {text}
    </span>
  ) : null;
}
export function Field({
  name,
  label,
  form,
  errors,
  change,
  area,
  children,
  ...props
}) {
  const Input = area ? "textarea" : "input";
  return (
    <div className="cw-field">
      <label htmlFor={name}>{label}</label>
      <Input
        id={name}
        name={name}
        value={form[name] ?? ""}
        onChange={(e) => change({ [name]: e.target.value })}
        aria-invalid={!!errors[name]}
        aria-describedby={errors[name] ? name + "-error" : undefined}
        {...props}
      />
      {children}
      <ErrorText text={errors[name]} id={name + "-error"} />
    </div>
  );
}
const icons = [
  Construction,
  Trash2,
  Droplets,
  Lightbulb,
  Waves,
  Building2,
  Trees,
  Ellipsis,
];
export function Details({ choices,form, change, errors }) {
  const Icon = icons[categories.indexOf(form.category)] || Ellipsis;
  return (
    <div className="cw-fields">
      <div className="cw-field">
        <label htmlFor="category">Category</label>
        <div className="category-picker">
          <Icon aria-hidden="true" size={26} />
          <select
            id="category"
            required
            value={form.category}
            aria-invalid={!!errors.category}
            aria-describedby={errors.category ? "category-error" : undefined}
            onChange={(e) => change({ category: e.target.value })}
          >
            <option value="">Choose a category</option>
            {choices.map(({name:c}) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" size={23} />
        </div>
        <ErrorText text={errors.category} id="category-error" />
      </div>
      <Field
        {...{ form, change, errors }}
        name="title"
        label="Issue title"
        placeholder="Pothole near the bus stop"
        maxLength={200}
        required
      />
      <Field
        {...{ form, change, errors }}
        name="description"
        label="Description"
        area
        maxLength={2000}
        required
        placeholder="What happened, where and how does it affect people?"
      >
        <small className="char-count">{form.description.length} / 2000</small>
      </Field>
    </div>
  );
}
