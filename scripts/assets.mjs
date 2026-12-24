// Deployment and development use the same explicit list. Never serve the repo root.
export const assets = new Map([
  ['index.html', 'text/html; charset=utf-8'],
  ['web/style.css', 'text/css'],
  ['web/follow.js', 'text/javascript'],
  ['web/app.js', 'text/javascript'],
  ['web/reviews.js', 'text/javascript'],
  ['web/forecast.js', 'text/javascript'],
  ['web/restore.js', 'text/javascript'],
  ['web/repeat.js', 'text/javascript'],
  ['web/dates.js', 'text/javascript'],
  ['web/organize.js', 'text/javascript'],
  ['web/effort.js', 'text/javascript'],
  ['web/search.js', 'text/javascript'],
  ['web/fatebook.js', 'text/javascript'],
  ['web/workspace.js', 'text/javascript'],
  ['web/record.js', 'text/javascript'],
  ['web/icon.svg', 'image/svg+xml'],
  ['web/icon-192.png', 'image/png'],
  ['web/icon-512.png', 'image/png'],
  ['manifest.webmanifest', 'application/manifest+json']
])
export const root = new URL('../', import.meta.url)
