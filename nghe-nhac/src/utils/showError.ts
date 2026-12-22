import { Alert } from 'react-native';

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Tells the user what did not work, and why. */
export function showError(title: string, error: unknown): void {
  Alert.alert(title, errorMessage(error));
}
