import { useKeepAwake } from 'expo-keep-awake';

/** Keeps the phone from locking itself for as long as this is shown. */
export function KeepScreenOn() {
  useKeepAwake();
  return null;
}
