import * as Haptics from "expo-haptics";

// Haptics are best-effort feedback: devices without a haptic engine (and
// web) reject these calls, and there is nothing useful to do about it.
function fire(feedback: Promise<void>) {
  feedback.catch(() => undefined);
}

export const haptic = {
  light: () => fire(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  selection: () => fire(Haptics.selectionAsync()),
  success: () => fire(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => fire(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => fire(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error))
};
