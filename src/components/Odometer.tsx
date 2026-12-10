import type { CSSProperties } from 'react'

/** A number that rolls into place like a mechanical tape counter. Assistive tech and text search get the plain value. */
export default function Odometer({ value }: { value: number }) {
  const text = value.toLocaleString('en-US')
  return <span className="odometer"><span className="visually-hidden">{text}</span><span aria-hidden="true">{[...text].map((c, i) => /\d/.test(c)
    ? <span key={i} className="odo-digit"><i style={{ '--digit': Number(c), '--i': i } as CSSProperties} /></span>
    : <span key={i} className="odo-mark" data-mark={c} />)}</span></span>
}
