// Regenerates the sample avatars of this folder.
//   npm i --no-save @dicebear/core@9.4.3 @dicebear/collection@9.4.2
//   node assets/avatars/dicebear/generate.cjs
const { createAvatar } = require('@dicebear/core');
const c = require('@dicebear/collection');
const fs = require('node:fs');
const path = require('node:path');

const styles = { lorelei: c.lorelei, notionists: c.notionists, 'open-peeps': c.openPeeps, thumbs: c.thumbs };
const COUNT = 24;

for (const [dir, style] of Object.entries(styles)) {
  fs.mkdirSync(path.join(__dirname, dir), { recursive: true });
  for (let i = 1; i <= COUNT; i++) {
    const n = String(i).padStart(2, '0');
    const svg = createAvatar(style, { seed: `unfix-${n}`, size: 128 }).toString();
    fs.writeFileSync(path.join(__dirname, dir, `${n}.svg`), svg);
  }
}
