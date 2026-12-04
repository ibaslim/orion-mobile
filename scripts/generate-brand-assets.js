/**
 * Generates every raster brand asset from ONE source logo in assets/brand/:
 *   logo.png (preferred: square, transparent background, at least 1024x1024) or logo.svg.
 * Outputs to assets/images/: icon.png, splash-icon.png, favicon.png, logo-mark.png and the
 * android-icon-* set.
 * Optional assets/brand/logo-mono.png / logo-mono.svg is used for the Android themed icon
 * (falls back to a solid silhouette of the logo).
 *
 *   node scripts/generate-brand-assets.js          regenerate if the source changed
 *   node scripts/generate-brand-assets.js --force  always regenerate   (npm run brand-assets)
 *
 * Also runs automatically on `expo prebuild` / `expo run:*` / EAS builds via
 * plugins/with-brand-assets.js. Needs the dev dependency `sharp`.
 *
 * BACKGROUND must match the background colours in app.json (android.adaptiveIcon.backgroundColor
 * and the expo-splash-screen plugin's backgroundColor).
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BRAND = path.join(ROOT, 'assets', 'brand');
const OUT = path.join(ROOT, 'assets', 'images');
const STAMP = path.join(BRAND, '.generated-hash');
const BACKGROUND = '#F8FAFC';

// name, canvas px, logo size as a fraction of the canvas, background (null = transparent), source
const TARGETS = [
  ['icon.png', 1024, 0.66, BACKGROUND, 'logo'],
  ['splash-icon.png', 1024, 0.9, null, 'logo'],
  ['favicon.png', 48, 0.8, BACKGROUND, 'logo'],
  ['logo-mark.png', 256, 0.94, null, 'logo'],
  // Android adaptive icons crop to the inner ~66%, so the foreground logo stays small.
  ['android-icon-foreground.png', 512, 0.5, null, 'logo'],
  ['android-icon-background.png', 512, 0, BACKGROUND, null],
  ['android-icon-monochrome.png', 432, 0.5, null, 'mono'],
];

/** First existing file among name.png / name.svg in assets/brand, or null. */
function findSource(name) {
  for (const ext of ['png', 'svg']) {
    const file = path.join(BRAND, `${name}.${ext}`);
    if (fs.existsSync(file)) return file;
  }
  return null;
}

function sourceHash(files) {
  const h = crypto.createHash('sha1');
  for (const f of files) if (f) h.update(path.basename(f)).update(fs.readFileSync(f));
  h.update(fs.readFileSync(__filename));
  return h.digest('hex');
}

async function generateBrandAssets({ force = false } = {}) {
  const logoPath = findSource('logo');
  if (!logoPath) throw new Error(`Missing source logo: add ${path.join(BRAND, 'logo.png')} (or logo.svg)`);
  const monoPath = findSource('logo-mono');

  const hash = sourceHash([logoPath, monoPath]);
  const outputsExist = TARGETS.every(([n]) => fs.existsSync(path.join(OUT, n)));
  if (!force && outputsExist && fs.existsSync(STAMP) && fs.readFileSync(STAMP, 'utf8') === hash) return false;

  const sharp = require('sharp');
  const sources = { logo: fs.readFileSync(logoPath), mono: fs.readFileSync(monoPath ?? logoPath) };
  if (logoPath.endsWith('.png')) {
    const { width = 0, height = 0 } = await sharp(sources.logo).metadata();
    if (Math.min(width, height) < 1024) {
      console.warn(`[brand-assets] ${path.basename(logoPath)} is ${width}x${height}; use at least 1024x1024 for a sharp app icon.`);
    }
  }
  fs.mkdirSync(OUT, { recursive: true });

  for (const [name, size, frac, bg, src] of TARGETS) {
    const canvas = sharp({
      create: { width: size, height: size, channels: 4, background: bg ?? { r: 0, g: 0, b: 0, alpha: 0 } },
    });
    const layers = [];
    if (src) {
      const box = Math.round(size * frac);
      let img = sharp(sources[src], { density: 600 }).resize(box, box, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      });
      // Without a dedicated mono source, flatten the logo to a solid silhouette.
      if (src === 'mono' && !monoPath) img = img.ensureAlpha().linear([0, 0, 0, 1], [0, 0, 0, 0]);
      layers.push({ input: await img.png().toBuffer(), gravity: 'center' });
    }
    await canvas.composite(layers).png().toFile(path.join(OUT, name));
  }
  fs.writeFileSync(STAMP, hash);
  return true;
}

module.exports = { generateBrandAssets };

if (require.main === module) {
  generateBrandAssets({ force: process.argv.includes('--force') })
    .then((changed) => console.log(changed ? 'Brand assets regenerated.' : 'Brand assets up to date.'))
    .catch((e) => {
      console.error(e.message);
      process.exit(1);
    });
}
