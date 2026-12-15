import { useState } from "react";
import { Category } from "./context/Category";
import { categories } from "./data/demo";
import { AuthProvider } from "./context/AuthContext";
import Routes from "./routes/Routes";
export default function App() {
  const [category, select] = useState(() => {
    try {
      const saved = sessionStorage.getItem("category");
      return categories.includes(saved) ? saved : "";
    } catch {
      return "";
    }
  });
  function choose(value) {
    select(value);
    try {
      sessionStorage.setItem("category", value);
    } catch {
      /* In-memory selection still works with storage disabled. */
    }
  }
  return (
    <Category.Provider value={{ category, choose }}>
      <AuthProvider>
        <Routes />
      </AuthProvider>
    </Category.Provider>
  );
}
