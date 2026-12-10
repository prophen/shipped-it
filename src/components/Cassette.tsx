export default function Cassette({ name, year, large = false }: { name: string; year: number; large?: boolean }) {
  return <div className={`cassette${large ? ' big' : ''}`} aria-hidden="true">
    <div className="cassette-label"><small className="cassette-edition">{year} REWIND</small><span className="cassette-name">{name}</span><i /></div>
    <div className="cassette-reels"><span className="reel" /><span className="reel" /></div>
  </div>
}
