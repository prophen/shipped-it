import { createElement as h } from 'react'
import type { Rewind } from '../lib/types'
import { cardHeadline, cardStats, coverageLabel } from '../lib/story'
// One fixed-size composition is rendered by React and Satori. No remote assets.
export function ShareCard({ rewind }: { rewind: Rewind }) {
  const stats = cardStats(rewind)
  const name = rewind.displayName.length > 55 ? `${rewind.displayName.slice(0, 52)}…` : rewind.displayName
  return h('div', { style: { display: 'flex', boxSizing: 'border-box', flexDirection: 'column', width: 1200, height: 630, padding: '42px 56px', backgroundColor: '#111a22', color: '#f5f0e7', fontFamily: 'DM Sans', position: 'relative', overflow: 'hidden' } },
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 24, color: '#f6b97a' } },
      h('span', { style: { fontWeight: 700 } }, 'SHIPPED IT'), h('span', {}, `${rewind.sample ? 'SAMPLE / ' : ''}${rewind.year}`)),
    h('div', { style: { display: 'flex', fontSize: name.length > 35 ? 28 : 34, marginTop: 36 } }, name),
    h('div', { style: { display: 'flex', fontSize: cardHeadline(rewind).length > 95 ? 40 : 52, fontWeight: 700, lineHeight: 1.08, letterSpacing: '-1.8px', marginTop: 12, height: 124, maxWidth: 1088 } }, cardHeadline(rewind)),
    h('div', { style: { display: 'flex', gap: 20, marginTop: 24, borderTop: '1px solid #59616b', paddingTop: 20 } }, ...stats.map(stat =>
      h('div', { key: stat.label, style: { display: 'flex', flexDirection: 'column', width: `${100 / Math.max(stats.length, 1)}%` } },
        h('span', { style: { fontSize: 62, fontWeight: 700, color: '#f6b97a', lineHeight: 1 } }, stat.value.toLocaleString('en-US')),
        h('span', { style: { fontSize: 21, marginTop: 10 } }, stat.label)))),
    h('div', { style: { display: 'flex', flexDirection: 'column', marginTop: 'auto', fontSize: 18, color: '#c1c8cd', gap: 8 } },
      h('span', {}, coverageLabel(rewind)), h('span', {}, 'shipped-it.netlify.app · Make your own rewind')),
  )
}
