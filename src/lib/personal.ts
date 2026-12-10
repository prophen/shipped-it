import type { Highlight } from './journey'

// How somebody dressed up a tape. Colours and stickers come from fixed lists, so they may appear in server-drawn
// previews. Words are different: anyone can edit a link, so a title or note could put words on another person's
// rewind. Those travel after the #, which browsers never send to the server, and are credited to the link's sender.
export const SHELLS = {
  ink: { name: 'Black', shell: '#171717', tray: '#2b2b2b' },
  mint: { name: 'Mint', shell: '#38d99a', tray: '#24b67d' },
  coral: { name: 'Coral', shell: '#ff6a57', tray: '#e04a38' },
  yellow: { name: 'Yellow', shell: '#ffd12e', tray: '#e2b112' },
  lilac: { name: 'Lilac', shell: '#b79bff', tray: '#9778ea' },
} as const
/** Outlines on a 24-unit square, drawn the same way by the page, the share image and the video. */
export const STICKERS = {
  star: { name: 'Star', fill: '#ffd12e', path: 'M12 2.5L14.9 8.6L21.5 9.5L16.7 14.1L17.9 20.7L12 17.5L6.1 20.7L7.3 14.1L2.5 9.5L9.1 8.6Z' },
  bolt: { name: 'Bolt', fill: '#ff6a57', path: 'M13.5 2L4.5 13.5L10.5 13.5L9.5 22L18.5 10L12.5 10Z' },
  heart: { name: 'Heart', fill: '#ff8ac2', path: 'M12 20.5C12 20.5 3 15 3 8.8C3 5.8 5.2 4 7.5 4C9.5 4 11.1 5.1 12 6.8C12.9 5.1 14.5 4 16.5 4C18.8 4 21 5.8 21 8.8C21 15 12 20.5 12 20.5Z' },
  boat: { name: 'Boat', fill: '#8fd3ff', path: 'M2.5 15.5L21.5 15.5L18.5 21L5.5 21ZM11 2.5L11 13.5L4 13.5ZM13 5.5L13 13.5L19 13.5Z' },
} as const
export type ShellId = keyof typeof SHELLS
export type StickerId = keyof typeof STICKERS
export interface Look { shell: ShellId; sticker: StickerId | null }
export interface Personal extends Look { title: string; notes: Record<string, string> }
export const PLAIN: Personal = { shell: 'ink', sticker: null, title: '', notes: {} }
export const MAX_TITLE = 40, MAX_NOTE = 100

/** One plain line: no control, invisible or direction-changing characters, and a hard length limit. */
export function cleanText(value: string, max: number): string {
  return [...value.normalize('NFC').replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').replace(/[​‎‏‪-‮⁠-⁩﻿]/g, '').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim()
}
const own = (table: object, key: string | null) => key !== null && Object.hasOwn(table, key)
export function readLook(search: string): Look {
  const params = new URLSearchParams(search), shell = params.get('shell'), sticker = params.get('sticker')
  return { shell: own(SHELLS, shell) ? shell as ShellId : 'ink', sticker: own(STICKERS, sticker) ? sticker as StickerId : null }
}
export function lookParams(look: Look): [string, string][] {
  return [...(look.shell !== 'ink' ? [['shell', look.shell] as [string, string]] : []), ...(look.sticker ? [['sticker', look.sticker] as [string, string]] : [])]
}
export const isPlayHash = (hash: string) => /^#journey(\?|$)/.test(hash)
/** Title and notes from the link, keeping only notes for items that exist in this rewind. */
export function readWords(items: Highlight[], hash: string): Pick<Personal, 'title' | 'notes'> {
  const params = new URLSearchParams(isPlayHash(hash) ? hash.slice('#journey?'.length) : ''), known = new Set(items.map(i => i.id)), notes: Record<string, string> = {}
  for (const entry of params.getAll('note').slice(0, 9)) {
    const cut = entry.indexOf(' '), id = entry.slice(0, cut), text = cleanText(entry.slice(cut + 1), MAX_NOTE)
    if (cut > 0 && known.has(id) && text) notes[id] = text
  }
  return { title: cleanText(params.get('title') ?? '', MAX_TITLE), notes }
}
/** The whole share link: picks and look where the server can see them, words only after the #. */
export function personalLink(link: string, selected: string[], personal: Personal): string {
  const url = new URL(link), words = new URLSearchParams(), title = cleanText(personal.title, MAX_TITLE)
  for (const [key, value] of lookParams(personal)) url.searchParams.set(key, value)
  if (title) words.set('title', title)
  for (const id of selected) { const note = cleanText(personal.notes[id] ?? '', MAX_NOTE); if (note) words.append('note', `${id} ${note}`) }
  url.hash = words.size ? `journey?${words}` : 'journey'
  return url.href
}
export const hasWords = (personal: Personal) => !!personal.title || Object.values(personal.notes).some(Boolean)
