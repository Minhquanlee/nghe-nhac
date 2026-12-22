// Android: the phone's own dialogs get the colors of the app instead of a gray box. The values are
// those of src/theme.ts.
const { AndroidConfig, withAndroidStyles } = require('expo/config-plugins');

/**
 * Always dark. The template's theme follows the phone, and "dark" of app.json only takes hold while
 * the app is starting: on a phone in light mode the dialogs then kept their black text.
 */
const PARENT = 'Theme.AppCompat.NoActionBar';

const THEME = {
  /** Buttons of dialogs, and the cursor in text fields: colors.primary */
  colorAccent: '#53E9B4',
  /** Lighter than the dimmed screen behind the dialog: colors.cardPressed */
  colorBackgroundFloating: '#15261F',
  /** radius.xl */
  dialogCornerRadius: '24dp',
};

module.exports = function withAndroidTheme(config) {
  return withAndroidStyles(config, (result) => {
    const parent = AndroidConfig.Styles.getAppThemeGroup();
    for (const [name, value] of Object.entries(THEME)) {
      result.modResults = AndroidConfig.Styles.assignStylesValue(result.modResults, {
        add: true,
        parent,
        name,
        value,
      });
    }
    AndroidConfig.Styles.getStyleParent(result.modResults, parent).$.parent = PARENT;
    return result;
  });
};
