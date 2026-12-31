/**
 * Draws Geo Fencing's marker pictures into assets/map/: planes and ships from the web app's own shapes, and
 * threat intel's from the Lucide icons its lists show.
 * They are signed distance fields: the picture holds how far each point is from the outline, not
 * colours, so the map can give one picture any colour, outline and size and it stays sharp.
 *
 *   node scripts/generate-map-icons.js     only needed after changing a shape
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const filled = (d) => `<path d="${d}"/>`;

/** A Lucide icon's lines, drawn a little heavier than in lists: they are smaller on the map. */
function lucide(name) {
  const folder = path.join(__dirname, '..', 'node_modules', 'lucide-react-native', 'dist', 'esm', 'icons');
  const source = fs.readFileSync(path.join(folder, `${name}.mjs`), 'utf8');
  // An icon that was renamed only points to its new file.
  const renamed = /^export \{ default \} from '\.\/([\w-]+)\.mjs'/.exec(source);
  if (renamed) return lucide(renamed[1]);
  const shapes = [...source.matchAll(/\[\s*"(path|circle|rect|line|polyline|polygon|ellipse)",\s*\{([^}]*)\}\s*\]/g)];
  // Each shape has a key.
  if (!shapes.length || shapes.length !== source.split(/\bkey: "/).length - 1) throw new Error(`Can't read Lucide's ${name}`);
  const lines = shapes.map(([, tag, attributes]) => {
    const pairs = [...attributes.matchAll(/(\w+):\s*"([^"]*)"/g)].filter(([, key]) => key !== 'key');
    return `<${tag} ${pairs.map(([, key, value]) => `${key}="${value}"`).join(' ')}/>`;
  });
  return `<g fill="none" stroke="#000" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${lines.join('')}</g>`;
}

/** All on a 24 x 24 canvas. The plane and the ship point north. */
const SHAPES = {
  plane: filled('M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9L2 14v2l8-2.5V19l-2 1.5V22l3-1 3 1v-1.5L12 19v-5.5L21 16z'),
  ship: filled('M12 2L19 20L12 16L5 20L12 2Z'),
  // The icons of THREAT_CATEGORIES in src/constants/threat-intel.ts, and one for several kinds together.
  'threat-leak': lucide('database'),
  'threat-tracking': lucide('hat-glasses'),
  'threat-news': lucide('newspaper'),
  'threat-exploit': lucide('bug'),
  'threat-defacement': lucide('shield-alert'),
  'threat-chat': lucide('message-circle'),
  'threat-social': lucide('users'),
  'threat-generic': lucide('globe'),
  'threat-market': lucide('store'),
  'threat-mixed': lucide('layers'),
};
/** The finished picture, at three pixels to a point, with room around the shape for its outline. */
const SIZE = 96;
const MARGIN = 12;
/** How many pixels the distance is measured over, and the value on the outline itself: MapLibre's own. */
const RADIUS = 8 * 3;
const CUTOFF = 0.25;
/** The shape is measured on a drawing this many times larger, for smooth edges. */
const DETAIL = 4;

async function draw(name, shape) {
  const large = SIZE * DETAIL;
  const scale = ((SIZE - 2 * MARGIN) * DETAIL) / 24;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${large}" height="${large}"><g transform="translate(${MARGIN * DETAIL} ${MARGIN * DETAIL}) scale(${scale})">${shape}</g></svg>`;
  const alpha = await sharp(Buffer.from(svg)).ensureAlpha().extractChannel(3).raw().toBuffer();
  const inside = (x, y) => x >= 0 && y >= 0 && x < large && y < large && alpha[y * large + x] > 127;

  // Every point where the shape begins or ends.
  const edge = [];
  for (let y = 0; y < large; y++) {
    for (let x = 0; x < large; x++) {
      if (inside(x, y) && !(inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1))) edge.push([x, y]);
    }
  }
  const pixels = Buffer.alloc(SIZE * SIZE * 4, 255);
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      const x = (column + 0.5) * DETAIL;
      const y = (row + 0.5) * DETAIL;
      let nearest = Infinity;
      for (const [ex, ey] of edge) nearest = Math.min(nearest, (ex - x) ** 2 + (ey - y) ** 2);
      const distance = (Math.sqrt(nearest) / DETAIL) * (inside(Math.floor(x), Math.floor(y)) ? -1 : 1);
      pixels[(row * SIZE + column) * 4 + 3] = Math.max(0, Math.min(255, Math.round(255 * (1 - (distance / RADIUS + CUTOFF)))));
    }
  }
  const file = path.join(__dirname, '..', 'assets', 'map', `${name}@3x.png`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp(pixels, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toFile(file);
  // Metro looks for the plain name; the same picture, at one pixel to a point.
  await sharp(file).resize(SIZE / 3).png().toFile(file.replace('@3x', ''));
}

Promise.all(Object.entries(SHAPES).map(([name, shape]) => draw(name, shape))).catch((error) => {
  console.error(error);
  process.exit(1);
});
