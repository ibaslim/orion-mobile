const fs = require('fs');
const os = require('os');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

/**
 * Keeps local Android builds working on Windows, including after `android/` is deleted and
 * regenerated (Continuous Native Generation).
 *
 * On every prebuild it rewrites android/local.properties (gitignored, wiped with the folder) with:
 *   - sdk.dir:   from ANDROID_HOME / ANDROID_SDK_ROOT, or the default Android Studio location.
 *   - cmake.dir: the newest CMake installed in the SDK. The default CMake 3.22.1 ships ninja 1.10,
 *                which fails on Windows' 260-character path limit while building the C++ code of
 *                react-native-worklets, reanimated, ... with
 *                `ninja: error: mkdir(...): No such file or directory`. CMake 3.31+ fixes it.
 * Other lines already in the file are kept.
 */
const MIN_CMAKE = '3.31';

function findSdkDir() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk'),
    path.join(os.homedir(), 'Library', 'Android', 'sdk'),
    path.join(os.homedir(), 'Android', 'Sdk'),
  ];
  return candidates.find((dir) => dir && fs.existsSync(dir)) ?? null;
}

function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Newest CMake version folder in the SDK, e.g. "3.31.6", or null. */
function findNewestCmake(sdkDir) {
  const cmakeRoot = path.join(sdkDir, 'cmake');
  if (!fs.existsSync(cmakeRoot)) return null;
  const versions = fs
    .readdirSync(cmakeRoot)
    .filter((name) => /^\d+(\.\d+)+$/.test(name) && fs.existsSync(path.join(cmakeRoot, name, 'bin')))
    .sort(compareVersions);
  return versions.length ? versions[versions.length - 1] : null;
}

// local.properties is a Java properties file: backslashes would be read as escapes.
const toPropertiesPath = (value) => value.replace(/\\/g, '/');

function writeLocalProperties(androidDir) {
  const sdkDir = findSdkDir();
  if (!sdkDir) {
    console.warn('[android-build-env] Android SDK not found; set ANDROID_HOME. Skipping local.properties.');
    return;
  }

  const file = path.join(androidDir, 'local.properties');
  const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean) : [];
  const keep = existing.filter((line) => !/^(sdk|cmake)\.dir\s*=/.test(line.trim()));
  const lines = [...keep, `sdk.dir=${toPropertiesPath(sdkDir)}`];

  const cmake = findNewestCmake(sdkDir);
  if (cmake) lines.push(`cmake.dir=${toPropertiesPath(path.join(sdkDir, 'cmake', cmake))}`);
  if (process.platform === 'win32' && (!cmake || compareVersions(cmake, MIN_CMAKE) < 0)) {
    console.warn(
      `[android-build-env] Install CMake ${MIN_CMAKE}+ from the Android SDK Manager (SDK Tools > CMake); ` +
        'older versions fail on long paths in the C++ build.'
    );
  }

  fs.writeFileSync(file, `${lines.join('\n')}\n`);
}

module.exports = function withAndroidBuildEnv(config) {
  return withDangerousMod(config, [
    'android',
    (config) => {
      writeLocalProperties(config.modRequest.platformProjectRoot);
      return config;
    },
  ]);
};
