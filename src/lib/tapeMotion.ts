import { sounds } from './tapePlayer'

// Decorative motion that crosses component boundaries (crate card -> tape). State never depends on it.
export function motionAllowed() { return !window.matchMedia('(prefers-reduced-motion: reduce)').matches }
export const wait = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms) })

/** The tape as it is on screen now: the cassette on wide layouts, the docked bar on small ones. */
function landingSpot(): HTMLElement | null {
  const visible = [...document.querySelectorAll<HTMLElement>('.tape-dock .cassette, .tape-dock .tape-mini')].filter(el => el.getClientRects().length > 0)
  return visible.find(el => el.classList.contains('cassette')) ?? visible[0] ?? null
}
/** A copy of the card's loaded artwork, or a plain titled tile when there is none. */
function makeGhost(card: HTMLElement, title: string): HTMLElement {
  const ghost = document.createElement('div')
  ghost.className = `flying-track ${[...card.classList].find(c => /^crate-(github|substack|youtube)$/.test(c)) ?? ''}`
  ghost.setAttribute('aria-hidden', 'true')
  const image = [...card.querySelectorAll('img')].find(img => img.complete && img.naturalWidth > 0 && !img.hidden)
  if (image) { const copy = new Image(); copy.src = image.currentSrc || image.src; copy.alt = ''; ghost.append(copy) }
  else ghost.textContent = title
  return ghost
}

/** Call after the pick is saved. Lifts the artwork off the card and drops it into the tape. */
export function flyToTape(button: HTMLElement, id: string, title: string) {
  sounds.prepare()
  if (!motionAllowed() || !button.animate) { sounds.drop(); return }
  button.animate([{ transform: 'scale(1.5) rotate(-9deg)', opacity: .3 }, { transform: 'scale(.92) rotate(2deg)', opacity: 1, offset: .65 }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,0,.2,1)' })
  const card = button.closest<HTMLElement>('.crate-card'), target = landingSpot()
  if (!card || !target) return
  const from = card.getBoundingClientRect(), to = target.getBoundingClientRect()
  const ghost = makeGhost(card, title)
  const width = Math.min(220, from.width), height = width * 9 / 16
  Object.assign(ghost.style, { width: `${width}px`, height: `${height}px`, left: `${from.left + (from.width - width) / 2}px`, top: `${Math.max(8, from.top)}px` })
  document.body.append(ghost)
  const start = ghost.getBoundingClientRect()
  const dx = to.left + to.width / 2 - (start.left + width / 2), dy = to.top + to.height / 2 - (start.top + height / 2)
  const lift = Math.min(0, dy) - 70
  const flight = ghost.animate([
    { transform: 'none', opacity: 1, easing: 'cubic-bezier(.2,.7,.4,1)' },
    { transform: `translate(${dx * .4}px, ${Math.max(lift, 16 - start.top)}px) scale(.8) rotate(-5deg)`, opacity: 1, offset: .45, easing: 'cubic-bezier(.6,0,.9,.5)' },
    { transform: `translate(${dx}px, ${dy}px) scale(.12) rotate(4deg)`, opacity: .9 },
  ], { duration: 620, fill: 'forwards' })
  const land = () => {
    ghost.remove()
    sounds.drop()
    target.animate([{ transform: 'none' }, { transform: 'translateY(5px) scale(.975)', offset: .3 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' })
    for (const reel of target.querySelectorAll('.reel')) reel.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 900, easing: 'cubic-bezier(.2,.7,.2,1)' })
    const row = [...document.querySelectorAll<HTMLElement>('.tracklist [data-track]')].find(li => li.dataset.track === id)
    row?.animate([{ backgroundColor: '#ffd12e66' }, { backgroundColor: '#ffd12e00' }], { duration: 900, easing: 'ease-out' })
  }
  flight.onfinish = land
  flight.oncancel = () => ghost.remove()
}

/** The tape has no room: it shakes its head. The status message carries the explanation. */
export function refuseTrack() {
  if (!motionAllowed()) return
  landingSpot()?.animate?.([0, -7, 6, -4, 2, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 340 })
}
