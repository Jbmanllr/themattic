import { createRoot } from "react-dom/client";
import "./base.css";
import "@themattic/core/themes/linear.css";
import { Overview } from "./Overview";
document.documentElement.classList.toggle(
  "dark",
  location.search.includes("dark"),
);
createRoot(document.getElementById("root")!).render(<Overview />);
