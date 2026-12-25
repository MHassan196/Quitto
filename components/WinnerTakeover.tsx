import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  SharedValue,
  withDelay,
  withSequence,
  withTiming
} from "react-native-reanimated";
import { haptic } from "@/lib/haptics";
import { EASE } from "@/lib/motion";
import { FELT, FONTS, SIZE } from "@/lib/theme";
import { FlyingCard, Frame, KeyframedCard } from "./keyframes";
import PlayingCard, { ACE_OF_SPADES, CARD_RATIO, CardSpec, GREEN_BACK, RED_BACK } from "./PlayingCard";
import { Avatar, PressScale } from "./ui";

const CARD_W = 108;
const CARD_H = CARD_W * CARD_RATIO;
const PILL = { width: 98, height: 29, top: 10 };
const SIDE_CARDS = [
  { x: -56, y: 14, r: -16 },
  { x: 56, y: 14, r: 16 }
];

/** Winner: a full-screen table grows out of the top, three cards fan out,
 * the middle one flips to the ace of spades and the winner's badge pops in. */
export default function WinnerTakeover({
  name,
  seat,
  rounds,
  onContinue
}: {
  name: string;
  seat: number;
  rounds: number;
  onContinue: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const end = reduceMotion ? 1 : 0;
  const grow = useSharedValue(end);
  const fan = useSharedValue(end * 2);
  const sides = useSharedValue(end);
  const badge = useSharedValue(end);
  const text = useSharedValue(end);
  const [cascade, setCascade] = useState(false);

  const centerX = width / 2;
  const cardTop = Math.max(insets.top + 60, height * 0.277);
  const textTop = cardTop + CARD_H + 78;

  useEffect(() => {
    if (reduceMotion) return;
    grow.value = withTiming(1, { duration: 750, easing: EASE.inOut });
    sides.value = withDelay(450, withTiming(1, { duration: 650, easing: EASE.spring }));
    fan.value = withDelay(
      590,
      withSequence(withTiming(1, { duration: 650, easing: EASE.spring }), withTiming(2, { duration: 760, easing: EASE.flip }))
    );
    badge.value = withDelay(1800, withTiming(1, { duration: 500, easing: EASE.spring }));
    text.value = withDelay(1700, withTiming(1, { duration: 600, easing: EASE.out }));
    const flip = setTimeout(() => haptic.success(), 1250);
    const fall = setTimeout(() => setCascade(true), 1900);
    return () => {
      clearTimeout(flip);
      clearTimeout(fall);
    };
  }, [reduceMotion, grow, sides, fan, badge, text]);

  const pillTop = insets.top >= 47 ? 11 : insets.top + 6;
  // Like the mockup's clip-path: the shell grows from the pill while its
  // content stays fixed in screen space.
  const shell = useAnimatedStyle(() => {
    const t = grow.value;
    return {
      left: interpolate(t, [0, 1], [(width - PILL.width) / 2, 0]),
      top: interpolate(t, [0, 1], [pillTop, 0]),
      width: interpolate(t, [0, 1], [PILL.width, width]),
      height: interpolate(t, [0, 1], [PILL.height, height]),
      borderRadius: interpolate(t, [0, 1], [15, 0])
    };
  });
  const content = useAnimatedStyle(() => {
    const t = grow.value;
    return {
      transform: [
        { translateX: -interpolate(t, [0, 1], [(width - PILL.width) / 2, 0]) },
        { translateY: -interpolate(t, [0, 1], [pillTop, 0]) }
      ]
    };
  });
  const middleFrames: Frame[] = [
    { at: 0, x: 0, y: 40, scale: 0.85, opacity: 0 },
    { at: 1, x: 0, y: 0 },
    { at: 1.5, x: 0, y: -24, rotateY: 90, scale: 1.12 },
    { at: 2, x: 0, y: -16, rotateY: 180, scale: 1.1, rotate: -2 }
  ];
  const badgeStyle = useAnimatedStyle(() => ({ opacity: badge.value, transform: [{ scale: 0.5 + 0.5 * badge.value }] }));
  // Animated styles run on the UI thread, so any helper they call must be a
  // worklet too. A plain JS helper here threw on the UI thread and closed the
  // app the moment someone won.
  const nameStyle = useAnimatedStyle(() => riseLine(text.value, 0));
  const subStyle = useAnimatedStyle(() => riseLine(text.value, 0.15));
  const buttonStyle = useAnimatedStyle(() => riseLine(text.value, 0.35));

  return (
    <Animated.View style={[styles.shell, shell]} accessibilityViewIsModal>
      <Animated.View style={[styles.inner, { width, height }, content]} pointerEvents="box-none">
        {cascade ? <Cascade centerX={centerX} top={cardTop + 40} /> : null}
        {SIDE_CARDS.map((c, i) => (
          <SideCard key={i} progress={sides} x={c.x} y={c.y} r={c.r} delay={i * 0.1} left={centerX - CARD_W / 2} top={cardTop} />
        ))}
        <KeyframedCard
          progress={fan}
          frames={middleFrames}
          back={GREEN_BACK}
          face={ACE_OF_SPADES}
          width={CARD_W}
          style={{ left: centerX - CARD_W / 2, top: cardTop }}
        />
        <Animated.View style={[styles.badge, { left: centerX - SIZE.avatarLg / 2 - 3, top: cardTop + CARD_H - 28 }, badgeStyle]}>
          <Avatar name={name} seat={seat} size="lg" ringColor={FELT.takeover} />
        </Animated.View>
        <Animated.Text style={[styles.name, { top: textTop }, nameStyle]} numberOfLines={1}>
          {name}
        </Animated.Text>
        <Animated.Text style={[styles.sub, { top: textTop + 38 }, subStyle]}>
          Wins the table · {rounds} round{rounds === 1 ? "" : "s"}
        </Animated.Text>
        <Animated.View style={[styles.buttonWrap, { top: textTop + 80 }, buttonStyle]}>
          <PressScale onPress={onContinue} style={styles.button} accessibilityRole="button" accessibilityLabel="See final standings">
            <Text style={styles.buttonText}>See final standings</Text>
          </PressScale>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/** One line of the winner text: fades and rises in once `t` passes `delay`. */
function riseLine(t: number, delay: number) {
  "worklet";
  return {
    opacity: interpolate(t, [delay, delay + 0.6], [0, 1], "clamp"),
    transform: [{ translateY: interpolate(t, [delay, delay + 0.6], [14, 0], "clamp") }]
  };
}

function SideCard({
  progress,
  x,
  y,
  r,
  delay,
  left,
  top
}: {
  progress: SharedValue<number>;
  x: number;
  y: number;
  r: number;
  delay: number;
  left: number;
  top: number;
}) {
  const style = useAnimatedStyle(() => {
    const t = interpolate(progress.value, [delay, 1], [0, 1], "clamp");
    return {
      opacity: t > 0 ? 1 : 0,
      transform: [
        { translateX: x * t },
        { translateY: 40 + (y - 40) * t },
        { scale: 0.85 + 0.15 * t },
        { rotate: `${r * t}deg` }
      ]
    };
  });
  return (
    <Animated.View style={[styles.abs, { left, top }, style]}>
      <PlayingCard card={GREEN_BACK} width={CARD_W} />
    </Animated.View>
  );
}

/** A short fall of cards flung from behind the fan. */
function Cascade({ centerX, top }: { centerX: number; top: number }) {
  const cards = useMemo(
    () =>
      Array.from({ length: 9 }).map((_, i) => {
        const dir = i % 2 ? 1 : -1;
        const dx = dir * (70 + Math.random() * 90);
        const rot = dir * (90 + Math.random() * 260);
        const card: CardSpec = i % 3 === 0 ? ACE_OF_SPADES : i % 3 === 1 ? RED_BACK : GREEN_BACK;
        const frames: Frame[] = [
          { at: 0, x: centerX - 20, y: top, opacity: 0 },
          { at: 0.35, x: centerX - 20 + dx * 0.45, y: top - 120 - Math.random() * 60, rotate: rot * 0.4 },
          { at: 1, x: centerX - 20 + dx, y: top + 380, rotate: rot }
        ];
        return { card, frames, duration: 1500 + Math.random() * 400, delay: i * 90 };
      }),
    [centerX, top]
  );
  return (
    <>
      {cards.map((c, i) => (
        <FlyingCard key={i} card={c.card} frames={c.frames} width={40} duration={c.duration} delay={c.delay} easing={EASE.cascade} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  shell: { position: "absolute", backgroundColor: FELT.takeover, overflow: "hidden", zIndex: 70 },
  inner: { position: "absolute", left: 0, top: 0 },
  abs: { position: "absolute" },
  badge: { position: "absolute", zIndex: 30 },
  name: { position: "absolute", left: 20, right: 20, textAlign: "center", color: "#fff", fontFamily: FONTS.display, fontSize: 30, letterSpacing: -0.9 },
  sub: { position: "absolute", left: 0, right: 0, textAlign: "center", color: "rgba(255,255,255,0.55)", fontFamily: FONTS.ui, fontSize: 13 },
  buttonWrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  button: { height: 42, paddingHorizontal: 18, borderRadius: 12, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  buttonText: { color: "#0F1110", fontFamily: FONTS.uiSemi, fontSize: 14 }
});
