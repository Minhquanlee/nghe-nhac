import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';

/** Ribbons of green light behind the tabs. The picture is almost black, so text stays readable. */
export function AppBackdrop() {
  return (
    <Image
      source={require('../../assets/backdrop.png')}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      transition={300}
      accessible={false}
    />
  );
}
