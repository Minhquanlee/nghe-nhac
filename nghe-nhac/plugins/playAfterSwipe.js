// Android: music goes on when the app is swiped away from the list of recent apps, as in other
// music apps.
//
// When that happens, Android calls the playback service of expo-audio, and the class it is built on
// (media3) then pauses the music. With "stopWithTask" Android does not call it. The service itself
// lives on in spite of the name, because the player is still connected to it.
//
// In app.json this plugin has to come before "expo-audio": the last plugin does its work first.
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const PLAYBACK_SERVICE = 'expo.modules.audio.service.AudioControlsService';

module.exports = function withPlayAfterSwipe(config) {
  return withAndroidManifest(config, (result) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(result.modResults);
    const service = application.service?.find(({ $ }) => $['android:name'] === PLAYBACK_SERVICE);
    if (!service) {
      throw new Error(`${PLAYBACK_SERVICE} is not in the Android manifest.`);
    }
    service.$['android:stopWithTask'] = 'true';
    return result;
  });
};
