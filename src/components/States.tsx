import { ArrowClockwise } from "@phosphor-icons/react"

export const Failed = ({ what, retry }: { what: string; retry: () => void }) => (
  <div className="failed" role="alert">
    <p>{what} did not load. The database sleeps when nobody is here and can take a few seconds to wake.</p>
    <button className="button" onClick={retry}>
      <ArrowClockwise weight="bold" /> Try again
    </button>
  </div>
)

export const Skeleton = ({ height }: { height: number }) => <div className="skeleton" style={{ height }} aria-label="Loading" role="status" />
