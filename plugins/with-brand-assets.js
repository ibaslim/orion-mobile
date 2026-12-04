const { execFileSync } = require('child_process');
const path = require('path');

/**
 * Regenerates the icon / splash / favicon PNGs from the logo in assets/brand (see
 * scripts/generate-brand-assets.js). Runs synchronously while the config resolves, so it must be
 * listed BEFORE expo-splash-screen in app.json to have the files ready when that plugin reads them.
 * Its output goes to stderr, so `expo config --json` (used by expo-doctor) stays valid JSON.
 * A failure (e.g. sharp not installed) only warns; the existing PNGs are used as they are.
 */
module.exports = function withBrandAssets(config) {
  try {
    execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'generate-brand-assets.js')], {
      stdio: ['inherit', 2, 2],
    });
  } catch {
    console.warn('[brand-assets] generation skipped; using existing PNGs in assets/images');
  }
  return config;
};
