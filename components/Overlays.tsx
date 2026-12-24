import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming
} from "react-native-reanimated";
import { EASE, wait } from "@/lib/motion";
import { ACCENT, FONTS, themedStyles } from "@/lib/theme";

type FeatherName = React.ComponentProps<typeof Feather>["name"];

export interface IslandMessage {
  id: number;
  color: string;
  icon: FeatherName;
  title: string;
  subtitle: string;
}

const PILL_W = 98;
const PILL_H = 29;
const OPEN_H = 62;

/** There is no public Dynamic Island API for this, so the alert is an
 * in-app pill that grows out of the top center and folds back after `hold`. */
export function IslandAlert({ message, hold = 2100 }: { message: IslandMessage | null; hold?: number }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const open = useSharedValue(0);
  const shown = useSharedValue(0);
  const openW = Math.min(width - 34, 360);
  // On phones with a camera island the pill sits over it; elsewhere just under the status bar.
  const top = insets.top >= 47 ? 11 : insets.top + 6;

  useEffect(() => {
    if (!message) return;
    shown.value = withSequence(withTiming(1, { duration: 120 }), withDelay(hold + 450, withTiming(0, { duration: 250 })));
    open.value = withSequence(
      withTiming(1, { duration: 550, easing: EASE.spring }),
      withDelay(hold - 550, withTiming(0, { duration: 550, easing: EASE.spring }))
    );
  }, [message, hold, open, shown]);

  const pill = useAnimatedStyle(() => ({
    opacity: shown.value,
    width: interpolate(open.value, [0, 1], [PILL_W, openW]),
    height: interpolate(open.value, [0, 1], [PILL_H, OPEN_H]),
    borderRadius: interpolate(open.value, [0, 1], [PILL_H / 2, OPEN_H / 2]),
    transform: [{ translateY: interpolate(open.value, [0, 1], [0, -2]) }]
  }));
  const content = useAnimatedStyle(() => ({
    opacity: interpolate(open.value, [0.55, 1], [0, 1], "clamp"),
    transform: [{ translateY: interpolate(open.value, [0.55, 1], [4, 0], "clamp") }]
  }));
  const icon = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(open.value, [0.55, 1], [0.6, 1], "clamp") }] }));

  if (!message) return null;
  return (
    <View pointerEvents="none" style={[styles.islandWrap, { top }]} accessibilityLiveRegion="polite">
      <Animated.View style={[styles.island, pill]} accessible accessibilityLabel={`${message.title}. ${message.subtitle}`}>
        <Animated.View style={[styles.islandIcon, { backgroundColor: message.color }, content, icon]}>
          <Feather name={message.icon} size={19} color="#fff" />
        </Animated.View>
        <Animated.View style={[styles.islandText, content]}>
          <Text style={styles.islandTitle} numberOfLines={1}>
            {message.title}
          </Text>
          <Text style={styles.islandSub} numberOfLines={1}>
            {message.subtitle}
          </Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** A small confirmation that springs up from the bottom and leaves after 1.6s. */
export function Toast({ message, onHidden }: { message: { id: number; text: string } | null; onHidden: () => void }) {
  const s = useStyles();
  const y = useSharedValue(80);
  useEffect(() => {
    if (!message) return;
    y.value = withSequence(
      withTiming(0, { duration: 500, easing: EASE.spring }),
      withDelay(1600, withTiming(80, { duration: 400, easing: EASE.out }, (finished) => finished && runOnJS(onHidden)()))
    );
  }, [message, y, onHidden]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  if (!message) return null;
  return (
    <View pointerEvents="none" style={styles.toastWrap} accessibilityLiveRegion="polite">
      <Animated.View style={[s.toast, style]}>
        <Text style={s.toastText}>{message.text}</Text>
      </Animated.View>
    </View>
  );
}

export interface SheetAction {
  label: string;
  destructive?: boolean;
  onPress: () => void;
}

/** A bottom action sheet that rises on the iOS sheet curve. */
export function ActionSheet({
  visible,
  title,
  actions,
  onClose
}: {
  visible: boolean;
  title?: string;
  actions: SheetAction[];
  onClose: () => void;
}) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      progress.value = withTiming(1, { duration: 500, easing: EASE.sheet });
    } else if (mounted) {
      progress.value = withTiming(0, { duration: 350, easing: EASE.sheet }, (finished) => finished && runOnJS(setMounted)(false));
    }
  }, [visible, mounted, progress]);

  const scrim = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.value) * 260 }] }));

  async function choose(action: SheetAction) {
    onClose();
    // Let the sheet drop away before the next step (e.g. a confirm dialog).
    await wait(260);
    action.onPress();
  }

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, s.scrim, scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Dismiss" />
      </Animated.View>
      <Animated.View style={[styles.actions, { bottom: 10 + insets.bottom }, sheet]}>
        <View style={s.actionGroup}>
          {title ? <Text style={s.actionTitle}>{title}</Text> : null}
          {actions.map((action, index) => (
            <Pressable
              key={action.label}
              onPress={() => choose(action)}
              style={({ pressed }) => [s.action, (index > 0 || !!title) && s.actionDivider, pressed && s.actionPressed]}
              accessibilityRole="button"
            >
              <Text style={[s.actionText, action.destructive && { color: ACCENT.red }]}>{action.label}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={onClose} style={({ pressed }) => [s.actionGroup, s.cancel, pressed && s.actionPressed]} accessibilityRole="button">
          <Text style={s.actionText}>Cancel</Text>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  islandWrap: { position: "absolute", left: 0, right: 0, alignItems: "center", zIndex: 60 },
  island: { backgroundColor: "#000", overflow: "hidden", flexDirection: "row", alignItems: "center" },
  islandIcon: { position: "absolute", left: 11, top: 11, width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  islandText: { position: "absolute", left: 62, right: 16, top: 13 },
  islandTitle: { color: "#fff", fontFamily: FONTS.uiSemi, fontSize: 13.5 },
  islandSub: { color: "rgba(255,255,255,0.6)", fontFamily: FONTS.ui, fontSize: 11.5, marginTop: 2 },
  toastWrap: { position: "absolute", left: 0, right: 0, bottom: 86, alignItems: "center", zIndex: 40 },
  actions: { position: "absolute", left: 10, right: 10 }
});

const useStyles = themedStyles((p) =>
  StyleSheet.create({
    toast: { backgroundColor: p.ink, paddingVertical: 9, paddingHorizontal: 14, borderRadius: 12 },
    toastText: { color: p.bg, fontFamily: FONTS.uiSemi, fontSize: 12.5 },
    scrim: { backgroundColor: p.scrim },
    actionGroup: { backgroundColor: p.sf, borderRadius: 14, overflow: "hidden" },
    actionTitle: { height: 38, textAlignVertical: "center", textAlign: "center", lineHeight: 38, fontFamily: FONTS.uiMedium, fontSize: 11.5, color: p.ink3 },
    action: { height: 48, alignItems: "center", justifyContent: "center" },
    actionDivider: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: p.hair },
    actionPressed: { backgroundColor: p.sf2 },
    actionText: { fontFamily: FONTS.uiSemi, fontSize: 15, color: p.ink },
    cancel: { marginTop: 6, height: 48, alignItems: "center", justifyContent: "center" }
  })
);
