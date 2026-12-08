const { withGradleProperties } = require('expo/config-plugins');

/**
 * Limits the Android build to the given CPU architectures (ABIs) by setting
 * `reactNativeArchitectures` in android/gradle.properties on every prebuild.
 *
 * By default React Native compiles its C++ code and packs native libraries for four ABIs
 * (armeabi-v7a, arm64-v8a, x86, x86_64). Building only arm64-v8a, the ABI of every current Android
 * phone, makes the build much faster and the APK much smaller.
 *
 * Trade-off: the APK won't install on 32-bit ARM phones or on x86/x86_64 emulators. For one build,
 * override it on the Gradle command line: `./gradlew assembleRelease -PreactNativeArchitectures=x86_64`.
 *
 * In app.json:  ["./plugins/with-android-abi", { "architectures": ["arm64-v8a"] }]
 */
const KNOWN_ABIS = ['armeabi-v7a', 'arm64-v8a', 'x86', 'x86_64'];
const DEFAULT_ABIS = ['arm64-v8a'];
const KEY = 'reactNativeArchitectures';

module.exports = function withAndroidAbi(config, { architectures = DEFAULT_ABIS } = {}) {
  const unknown = architectures.filter((abi) => !KNOWN_ABIS.includes(abi));
  if (architectures.length === 0 || unknown.length > 0) {
    throw new Error(
      `[android-abi] "architectures" must be a non-empty list of ${KNOWN_ABIS.join(', ')}; got ${JSON.stringify(architectures)}.`
    );
  }

  return withGradleProperties(config, (config) => {
    const value = architectures.join(',');
    const entry = config.modResults.find((item) => item.type === 'property' && item.key === KEY);
    if (entry) {
      entry.value = value;
    } else {
      config.modResults.push({ type: 'property', key: KEY, value });
    }
    return config;
  });
};
