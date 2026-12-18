import { createRoot } from "react-dom/client"
import "./base.css"
import "@themattic/core/themes/linear.css"
import { Overview } from "./Overview"
const dark =
  new URLSearchParams(location.search).has("dark") ||
  location.search.toLowerCase().includes("dark")
document.documentElement.classList.toggle("dark", dark)
createRoot(document.getElementById("root")!).render(<Overview />)
