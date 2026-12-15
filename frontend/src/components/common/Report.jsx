import { ArrowUpRight } from "lucide-react";
import { Action } from "./Civic";
export default function Report() {
  return (
    <Action to="/report">
      Report an issue <ArrowUpRight size={18} aria-hidden="true" />
    </Action>
  );
}
