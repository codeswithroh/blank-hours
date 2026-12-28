import { ArrowUpRight, GithubLogo } from "@phosphor-icons/react"
import { MARK_DOTS } from "../lib/mark"

const REPOSITORY = "https://github.com/codeswithroh/blank-hours"

export type PageName = "home" | "desk" | "method"

const LINKS: { page: PageName; href: string; label: string }[] = [
  { page: "home", href: "/", label: "Diwali night" },
  { page: "desk", href: "/desk/", label: "Desk" },
  { page: "method", href: "/method/", label: "Method" },
]

export const Mark = () => (
  <svg className="mark" viewBox="0 0 64 64" aria-hidden="true">
    {MARK_DOTS.map(({ x, y, radius, hollow }) => (
      <circle key={x + y} className={hollow ? "mark-hollow" : "mark-solid"} cx={x} cy={y} r={hollow ? radius - 1.2 : radius} />
    ))}
  </svg>
)

export const Nav = ({ page }: { page: PageName }) => (
  <header className="nav">
    <a className="brand" href="/">
      <Mark />
      <span>Blank Hours</span>
    </a>
    <nav aria-label="Main">
      {LINKS.map((link) => (
        <a key={link.page} href={link.href} aria-current={link.page === page ? "page" : undefined}>
          {link.label}
        </a>
      ))}
      <a className="nav-icon" href={REPOSITORY} aria-label="Source code on GitHub" title="Source code">
        <GithubLogo weight="fill" />
      </a>
    </nav>
  </header>
)

const SOURCES = [
  { href: "https://registry.opendata.aws/openaq/", label: "OpenAQ archive on AWS" },
  { href: "https://www.newslaundry.com/2026/11/12/cpcb-has-an-explanation-for-missing-diwali-data-it-doesnt-have-a-solution", label: "Newslaundry on the 1,000 limit" },
  { href: "https://www.naturalearthdata.com/", label: "Natural Earth outlines" },
]

export const Footer = () => (
  <footer className="footer">
    <div className="footer-brand">
      <Mark />
      <p>
        Readings come from CPCB, DPCC, IMD, IITM, UPPCB and HSPCB monitors through OpenAQ. Rebuilt hours are our estimates, never
        official data.
      </p>
    </div>
    <ul>
      {SOURCES.map((source) => (
        <li key={source.href}>
          <a href={source.href}>
            {source.label} <ArrowUpRight />
          </a>
        </li>
      ))}
    </ul>
  </footer>
)
