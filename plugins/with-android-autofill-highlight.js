const { AndroidConfig, withAndroidStyles } = require('expo/config-plugins');

/**
 * Turns off Android's autofill highlight by setting `android:autofilledHighlight` to transparent in
 * the app theme (android/app/src/main/res/values/styles.xml) on every prebuild.
 *
 * When Android autofill (Google, a password manager) fills a field, the system paints a yellow
 * highlight over the input. It ignores the app's styles, so on the themed fields it shows as a
 * yellow block inside the white box. The fields already look filled, so the highlight adds nothing.
 *
 * The attribute exists from API 26 (Android 8), hence `tools:targetApi`; older versions have no
 * autofill framework.
 */
module.exports = function withAndroidAutofillHighlight(config) {
  return withAndroidStyles(config, (config) => {
    config.modResults = AndroidConfig.Styles.assignStylesValue(config.modResults, {
      add: true,
      parent: AndroidConfig.Styles.getAppThemeGroup(),
      name: 'android:autofilledHighlight',
      value: '@android:color/transparent',
      targetApi: '26',
    });
    return config;
  });
};
