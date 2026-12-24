import React, { useEffect } from "react";
import { StyleProp, StyleSheet, ViewStyle } from "react-native";
import Animated, {
  EasingFunction,
  EasingFunctionFactory,
  SharedValue,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming
} from "react-native-reanimated";
import PlayingCard, { CARD_RATIO, CardSpec } from "./PlayingCard";

/** One keyframe at offset `at` (0–1). Missing channels use identity values. */
export interface Frame {
  at: number;
  x: number;
  y: number;
  scale?: number;
  rotate?: number;
  rotateY?: number;
  opacity?: number;
}

/** Like a WAAPI animation with a global easing: one eased progress value,
 * linearly interpolated between keyframe offsets. */
export function useFrameStyle(progress: SharedValue<number>, frames: Frame[]) {
  const at = frames.map((f) => f.at);
  const xs = frames.map((f) => f.x);
  const ys = frames.map((f) => f.y);
  const scales = frames.map((f) => f.scale ?? 1);
  const rotates = frames.map((f) => f.rotate ?? 0);
  const flips = frames.map((f) => f.rotateY ?? 0);
  const opacities = frames.map((f) => f.opacity ?? 1);
  return useAnimatedStyle(() => {
    const t = progress.value;
    return {
      opacity: interpolate(t, at, opacities),
      transform: [
        { perspective: 900 },
        { translateX: interpolate(t, at, xs) },
        { translateY: interpolate(t, at, ys) },
        { scale: interpolate(t, at, scales) },
        { rotateY: `${interpolate(t, at, flips)}deg` },
        { rotate: `${interpolate(t, at, rotates)}deg` }
      ]
    };
  });
}

/** Rotation around Y at the current progress, to decide which side of a card faces up. */
export function useFlipSides(progress: SharedValue<number>, frames: Frame[]) {
  const at = frames.map((f) => f.at);
  const flips = frames.map((f) => f.rotateY ?? 0);
  const back = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, at, flips) < 90 ? 1 : 0 }));
  const face = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, at, flips) >= 90 ? 1 : 0 }));
  return { back, face };
}

/** A card with a back and an optional face that follows a keyframe path. */
export function KeyframedCard({
  progress,
  frames,
  back,
  face,
  width,
  style
}: {
  progress: SharedValue<number>;
  frames: Frame[];
  back: CardSpec;
  face?: CardSpec;
  width: number;
  style?: StyleProp<ViewStyle>;
}) {
  const motion = useFrameStyle(progress, frames);
  const sides = useFlipSides(progress, frames);
  const height = width * CARD_RATIO;
  return (
    <Animated.View pointerEvents="none" style={[styles.abs, { width, height }, style, motion]}>
      <Animated.View style={[StyleSheet.absoluteFill, face ? sides.back : null]}>
        <PlayingCard card={back} width={width} />
      </Animated.View>
      {face ? (
        <Animated.View style={[StyleSheet.absoluteFill, styles.mirrored, sides.face]}>
          <PlayingCard card={face} width={width} />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

/** A card that plays its keyframes once on mount, positioned in the parent's coordinates. */
export function FlyingCard({
  frames,
  card,
  width,
  duration,
  delay = 0,
  easing,
  onDone
}: {
  frames: Frame[];
  card: CardSpec;
  width: number;
  duration: number;
  delay?: number;
  easing: EasingFunction | EasingFunctionFactory;
  onDone?: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) {
      onDone?.();
      return;
    }
    progress.value = withDelay(
      delay,
      withTiming(1, { duration, easing }, (finished) => {
        if (finished && onDone) runOnJS(onDone)();
      })
    );
    // A flight is fire-and-forget: it starts once on mount.
  }, []);
  return <KeyframedCard progress={progress} frames={frames} back={card} width={width} style={{ zIndex: 10 }} />;
}

const styles = StyleSheet.create({
  abs: { position: "absolute", left: 0, top: 0 },
  // Past 90° the parent's rotateY shows its content mirrored, so the face is
  // pre-mirrored to read correctly. Android ignores a parent's rotation when
  // culling backfaces, so we swap sides by opacity instead of backfaceVisibility.
  mirrored: { transform: [{ scaleX: -1 }] }
});
