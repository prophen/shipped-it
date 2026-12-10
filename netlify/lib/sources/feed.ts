import { XMLParser, XMLValidator } from 'fast-xml-parser'
import { YEAR } from '../../../src/lib/types.ts'
import type { Coverage, FactItem } from '../../../src/lib/types.ts'
export function parseXml(text: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text) || XMLValidator.validate(text) !== true) throw new Error('Invalid feed')
  return new XMLParser({ ignoreAttributes: false, processEntities: false, parseTagValue: false }).parse(text)
}
export function list<T>(value: T | T[] | undefined): T[] { return value === undefined ? [] : Array.isArray(value) ? value : [value] }
export function date2026(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.getUTCFullYear() === YEAR ? date.toISOString() : null
}
export function title(value: unknown): string {
  // Strip control characters from upstream titles before displaying or prompting.
  // eslint-disable-next-line no-control-regex
  return (typeof value === 'string' ? value.replace(/<[^>]*>/g, '').replace(/[\x00-\x1f]/g, ' ').trim() : '').slice(0, 100) || 'Untitled'
}
export function coverage(items: FactItem[], truncated: boolean, note: string): Coverage {
  const dates = items.map(i => i.date).sort()
  return { count: items.length, oldest: dates[0] ?? null, newest: dates.at(-1) ?? null, truncated, note }
}
