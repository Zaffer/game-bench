// Icons share a 24-unit square with a two-unit optical margin.
export const healthPath = 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7z'
export const fragPath =
  'M9 1h7l5 5-1.4 1.5L15 3.2V6H9zm-.5 6h7a7.1 7.1 0 0 1 2.8 3.8H5.7A7.1 7.1 0 0 1 8.5 7ZM5 12h6.4v4H5zm7.6 0H19v4h-6.4zm-7 5.2h5.8V22a7.1 7.1 0 0 1-5.8-4.8zm7 0h5.9a7.1 7.1 0 0 1-5.9 4.8z'
const paths = {
  jacket: '<path d="m9 2-6 3-2 10 3 1 2-6v11h12V10l2 6 3-1-2-10-6-3-3 5-3-5ZM12 7v14m-5-8h3m4 0h3"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="1"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  defense:
    '<path d="M3 3.8 12 1l9 2.8V12c-.1 3.5-4 8-9 10-5-2-8.9-6.5-9-10V3.8Z"/><path d="m6.7 11 5.3-3.6 5.3 3.6m-10.6 4 5.3-3.6 5.3 3.6"/>',
  drone:
    '<circle cx="5" cy="5" r="4"/><circle cx="19" cy="5" r="4"/><circle cx="5" cy="19" r="4"/><circle cx="19" cy="19" r="4"/><path d="M5 5l14 14M5 19 19 5"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  magazine: '<path d="M5 4h14M6 6l2 15h12L17 6Zm4 2 1.5 10M14 8l1.5 10"/>',
  play: '<path fill="currentColor" stroke="none" d="M5 2 22 12 5 22Z"/>',
  map: '<path d="M2 5 8.5 2l7 3L22 2v17l-6.5 3-7-3L2 22V5ZM8.5 2v17m7-14v17"/>',
  crosshair:
    '<circle cx="12" cy="12" r="8.5"/><path d="M12 0v7m0 10v7M0 12h7m10 0h7"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  armory:
    '<path stroke="none" fill="currentColor" d="M.2 9h5.1l1.6-1.3h3V6.4h.9l.4.4h3.1l.4-.4h1.2v2.1H18V7.4h1v1.1h1v.9h2.8v-.6H24v2h-1.2v-.4H20v1.2h-5.9l1.7 3.8-2.5.9-1.6-4.1H9.4l-.4 1H7.8l-1 3H4.5l1.7-5.1-2-.1-.6 1.3-3.4 1.5z"/>',
  controls:
    '<path d="M7.3 5.5h9.4c2 0 3.2 1.2 3.9 3.6l1.5 6.9c.6 3.2-2 4.6-4 2.5l-2.5-2.8H8.4l-2.5 2.8c-2 2.1-4.6.7-4-2.5L3.4 9c.7-2.3 1.9-3.5 3.9-3.5Z"/><path d="M5.5 10.5h5m-2.5-2.4v4.8M15 11.6h.5m2-2.4h.5"/>',
  settings:
    '<path d="m9.5 2-.6 2.5-1.9 1-2.5-.7L2 9l1.9 1.8v2.4L2 15l2.5 4.2 2.5-.7 1.9 1 .6 2.5h5l.6-2.5 1.9-1 2.5.7L22 15l-1.9-1.8v-2.4L22 9l-2.5-4.2-2.5.7-1.9-1-.6-2.5z"/><circle cx="12" cy="12" r="3.4"/>',
  speaker:
    '<path fill="currentColor" stroke="none" d="M2 8h4l6-5v18l-6-5H2z"/><path d="M15.6 8.8a4.5 4.5 0 0 1 0 6.4m3-9.5a8.65 8.65 0 0 1 0 12.6"/>',
  muted: '<path fill="currentColor" stroke="none" d="M2 8h4l6-5v18l-6-5H2z"/><path d="m15.5 9 6 6m0-6-6 6"/>',
  expand: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6"/>',
  shrink: '<path d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/>',
  trophy:
    '<path d="M6 4H2v2a6 6 0 0 0 6 6m10-8h4v2a6 6 0 0 1-6 6M6 2.5h12v6C18 13 14.5 15 12 15s-6-2-6-6.5zM12 15v4m-5 2h10m-8-.5 2-2h2l2 2"/>',
  medal:
    '<path d="m4 2 4.6 8m11.4-8-5 8M8.7 2l3.3 5.6L15.3 2"/><circle cx="12" cy="15.5" r="6.2"/><path d="m12 12.5.9 1.9 2.1.2-1.6 1.4.5 2.2-1.9-1-1.9 1 .5-2.2L9 14.6l2.1-.2z" stroke-width=".7" fill="currentColor"/>',
  back: '<path d="m11 4-8 8 8 8M3 12h18"/>',
  next: '<path d="m8 4 8 8-8 8"/>',
  pause: '<path stroke-width="5.2" d="M7 3v18M17 3v18"/>',
  check: '<path stroke-width="3" d="m3 12 6 6L21 5"/>',
  home: '<path d="M3 20v-9l9-8 9 8v9h-6v-7H9v7z"/>',
  reset: '<path d="M4 11a8.4 8.4 0 1 1 1.3 6.2M4 3v8h8"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  health: `<path d="${healthPath}" stroke="none" fill="currentColor"/>`,
  frag: `<path fill="currentColor" stroke="none" d="${fragPath}"/><circle cx="6.4" cy="4.3" r="2.1" stroke-width="1.3"/>`,
  roll: '<path d="m3 4 8 8-8 8m9-16 8 8-8 8" stroke-width="3.6"/>',
  jet: '<path fill="currentColor" stroke="none" d="m12 .25 1.7 2.7.8 5.7 8.6 6.2v2.45l-8.7-2.28-.72 4.15 3.6 2.25v1.88L12 22.1l-5.28 1.2v-1.88l3.6-2.25L9.6 15 .9 17.3v-2.45l8.6-6.2.8-5.7z"/>',
  target: '<path d="M12 2 22 12 12 22 2 12z"/><path d="m12 9 3 3-3 3-3-3z" fill="currentColor"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 5v7l5 2"/>',
  star: '<path d="m12 1.8 3 6.8 7.3.5-5.5 5 1.9 7.5-6.7-4-6.7 4 1.9-7.5-5.5-5L9 8.6z" fill="currentColor" stroke="none"/>',
}

export type Icon = keyof typeof paths
export function icon(name: Icon) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round">' +
    paths[name] +
    '</svg>'
  )
}
