import * as Haptics from 'expo-haptics';

// Small vibrations that make taps feel physical. Failures are ignored: the tap still works.

/** Light tap for play, pause, next, previous and similar buttons. */
export function tapFeedback(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/** Selection tick, for toggles like the heart. */
export function selectionFeedback(): void {
  Haptics.selectionAsync().catch(() => undefined);
}

/** Success buzz, for example when an import finishes. */
export function successFeedback(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
