// The picture that the lock screen, the notification and the Dynamic Island show for a song
// without a cover. They only take the address of a file, so the app's own picture becomes one.
import { Asset } from 'expo-asset';

let uri: string | undefined;

/** Call once at startup. Without the file the phone shows a picture of its own. */
export async function prepareNoCover(): Promise<void> {
  try {
    const picture = Asset.fromModule(require('../../assets/no-cover.png'));
    // On Android this one only knows the name of a picture inside the app and takes that for a
    // file. A new one with the same details does make the file.
    const { name, type, hash, uri: source } = picture;
    const { localUri } = await new Asset({ name, type, hash, uri: source }).downloadAsync();
    uri = localUri?.startsWith('file:') ? localUri : undefined;
  } catch (error) {
    console.warn('No picture for songs without a cover:', error);
  }
}

export function noCoverUri(): string | undefined {
  return uri;
}
