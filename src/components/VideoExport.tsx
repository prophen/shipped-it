import { useEffect, useRef, useState } from 'react'
import type { Rewind } from '../lib/types'
import { canMakeVideo, makeVideo } from '../lib/videoExport'
import type { VideoProgress } from '../lib/videoExport'
import { videoScene } from '../lib/videoScene'
import { soundAvailable, soundOn, stopMusic } from '../lib/tapePlayer'
import type { Personal } from '../lib/personal'
import Cassette from './Cassette'

type State = { step: 'idle' } | { step: 'making'; progress: VideoProgress } | { step: 'done'; file: File; sound: boolean; url: string; canShare: boolean }

export default function VideoExport({ rewind, selected, personal }: { rewind: Rewind; selected: string[]; personal: Personal }) {
  const [supported, setSupported] = useState<boolean | null>(null)
  const [state, setState] = useState<State>({ step: 'idle' })
  const [error, setError] = useState('')
  const [sound, setSound] = useState(soundOn)
  const job = useRef<AbortController | null>(null)
  const finished = useRef<HTMLHeadingElement>(null)
  const url = state.step === 'done' ? state.url : null
  useEffect(() => { let active = true; void canMakeVideo().catch(() => false).then(ok => { if (active) setSupported(ok) }); return () => { active = false } }, [])
  useEffect(() => { if (!url) return; finished.current?.focus({ preventScroll: true }); return () => URL.revokeObjectURL(url) }, [url])
  // A changed design or note makes a finished or half-made video out of date.
  const design = JSON.stringify(personal)
  const [made, setMade] = useState(design)
  if (made !== design) { setMade(design); setState({ step: 'idle' }) }
  useEffect(() => () => job.current?.abort(), [design])
  const seconds = Math.round(videoScene(rewind, selected, {}, personal).duration)

  async function start() {
    const controller = new AbortController(); job.current?.abort(); job.current = controller
    setError(''); setState({ step: 'making', progress: { stage: 'artwork', done: 0 } })
    try {
      const file = await makeVideo(rewind, selected, personal, sound, controller.signal, progress => { if (!controller.signal.aborted) setState({ step: 'making', progress }) })
      if (controller.signal.aborted) return
      const canShare = !!navigator.canShare?.({ files: [file] })
      setState({ step: 'done', file, sound, url: URL.createObjectURL(file), canShare })
    } catch {
      if (controller.signal.aborted) return
      setState({ step: 'idle' }); setError('The video could not be finished in this browser. Your tape is unchanged; try again, or share the link instead.')
    }
  }
  async function share(file: File) {
    try { await navigator.share({ files: [file], title: `${rewind.displayName}, ${rewind.year} on tape` }) }
    catch (e) { if (!(e instanceof Error && e.name === 'AbortError')) setError('Sharing is not available here. Download the video instead.') }
  }
  return <section className="video-export" aria-label="Save the tape as a video">
    {state.step === 'done' ? <div className="video-done">
      <video src={state.url} controls playsInline loop muted={!state.sound} onPlay={() => stopMusic()} preload="auto" aria-label={`Video of ${rewind.displayName}’s ${rewind.year} tape. It shows the tracks and totals listed above.`} />
      <div><h2 ref={finished} tabIndex={-1}>Your video is ready</h2><p className="fine">{seconds} seconds, vertical, {(state.file.size / 1_000_000).toFixed(1)} MB, {state.sound ? 'with sound' : 'no sound'}. It only exists in this tab until you save it.</p>
        <div className="actions">{state.canShare && <button onClick={() => void share(state.file)}>Share video</button>}<a className={`button${state.canShare ? ' secondary' : ''}`} href={state.url} download={state.file.name}>Download video</a></div></div>
    </div> : state.step === 'making' ? <div className="recording">
      <Cassette name={rewind.displayName} year={rewind.year} progress={state.progress.done} look={personal} title={personal.title} />
      <div className="recording-note"><p className="recording-light"><span className="loading-dot" aria-hidden="true" />{state.progress.stage === 'artwork' ? 'Gathering artwork' : 'Recording'}<span className="recording-time">{Math.floor(state.progress.done * 100)}%</span></p>
        <progress max={1} value={state.progress.done} aria-label="Recording your video" />
        <p>Keep this tab open. The video is made on your device.</p>
        <button className="small secondary" onClick={() => { job.current?.abort(); setState({ step: 'idle' }) }}>Cancel</button></div>
    </div> : <>
      <h2>Save it as a video</h2>
      <p className="fine">{supported === false ? 'This browser can’t make MP4 videos. Try a current version of Chrome, Edge or Safari; the link and share image work everywhere.' : `A ${seconds}-second vertical video of this tape for Reels, Shorts, TikTok or a group chat. Made on your device, never uploaded by us.`}</p>
      {supported !== false && soundAvailable() && <label className="consent video-sound"><input type="checkbox" checked={sound} onChange={e => setSound(e.target.checked)} /> Include the soundtrack: deck sounds and a soft loop that fills out in your busier months</label>}
      {supported !== false && <button disabled={!supported} onClick={() => void start()}>● Record the video</button>}
    </>}
    {error && <p role="alert">{error}</p>}
  </section>
}
