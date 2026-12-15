import { realProviders } from "./administration";
// Logical operations only. Bind approved API functions here when contracts exist.
// Tests replace this module in an isolated browser, never through runtime flags.
export const providers = Object.freeze(realProviders);
export const available = (name) => typeof providers[name] === "function";
export function request(name, input = {}, options = {}) {
  if (!available(name))
    return Promise.reject(
      new Error("This service is unavailable. No changes were sent."),
    );
  return Promise.resolve().then(() => providers[name](input, options));
}
