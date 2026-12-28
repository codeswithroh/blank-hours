import "@fontsource/redaction/latin-400.css"
import "@fontsource/redaction-50/latin-400.css"
import "@fontsource/redaction-70/latin-400.css"
import "@fontsource-variable/instrument-sans"
import { StrictMode, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import "../styles/base.css"

export const mount = (page: ReactNode) => createRoot(document.getElementById("root")!).render(<StrictMode>{page}</StrictMode>)
