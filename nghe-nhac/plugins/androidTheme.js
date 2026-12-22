// Android: the phone's own dialogs get the colors of the app instead of a gray box. The values are
// those of src/theme.ts.
const { AndroidConfig, withAndroidStyles } = require('expo/config-plugins');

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
    return result;
  });
};
