// Android: what the phone draws itself around and over the app (dialogs, the bar with its three
// buttons) gets the look of the app. The colors are those of src/theme.ts.
const {
  AndroidConfig,
  CodeGenerator,
  withAndroidStyles,
  withMainApplication,
} = require('expo/config-plugins');

const THEME = [
  /** Buttons of dialogs, and the cursor in text fields: colors.primary */
  { name: 'colorAccent', value: '#53E9B4' },
  /** Lighter than the dimmed screen behind the dialog: colors.cardPressed */
  { name: 'colorBackgroundFloating', value: '#15261F' },
  /** radius.xl */
  { name: 'dialogCornerRadius', value: '24dp' },
  /** No strip behind the three buttons: the app goes on behind them. Needs Android 10. */
  { name: 'android:enforceNavigationBarContrast', value: 'false' },
];

function withThemeValues(config) {
  return withAndroidStyles(config, (result) => {
    for (const item of THEME) {
      result.modResults = AndroidConfig.Styles.assignStylesValue(result.modResults, {
        ...item,
        add: true,
        parent: AndroidConfig.Styles.getAppThemeGroup(),
      });
    }
    return result;
  });
}

/**
 * "dark" of app.json only takes hold while the first screen is already being made. On a phone in
 * light mode that is too late: black text on the dark dialogs, a white bar at the bottom.
 */
function withDarkFromTheStart(config) {
  return withMainApplication(config, (result) => {
    const delegate = 'androidx.appcompat.app.AppCompatDelegate';
    result.modResults.contents = CodeGenerator.mergeContents({
      src: result.modResults.contents,
      newSrc: `    ${delegate}.setDefaultNightMode(${delegate}.MODE_NIGHT_YES)`,
      tag: 'dark-from-the-start',
      anchor: /super\.onCreate\(\)/,
      offset: 1,
      comment: '//',
    }).contents;
    return result;
  });
}

module.exports = function withAndroidTheme(config) {
  return withDarkFromTheStart(withThemeValues(config));
};
