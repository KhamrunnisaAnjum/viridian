import { useState } from "react";
import { Category } from "./context/Category";
import Shell from "./components/layout/Shell";
import Routes from "./routes/Routes";
export default function App() {
  const [category, select] = useState(
    () => sessionStorage.getItem("category") || "",
  );
  function choose(value) {
    select(value);
    sessionStorage.setItem("category", value);
  }
  return (
    <Category.Provider value={{ category, choose }}>
      <Shell>
        <Routes />
      </Shell>
    </Category.Provider>
  );
}
