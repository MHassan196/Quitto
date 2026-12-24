import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { haptic } from "@/lib/haptics";
import { EASE } from "@/lib/motion";
import { ACCENT, FONTS } from "@/lib/theme";
import { Frame, KeyframedCard } from "./keyframes";
import Odometer from "./Odometer";
import { PENALTY_CARD, RED_BACK } from "./PlayingCard";
import { Avatar } from "./ui";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PenaltyInfo {
  name: string;
  seat: number;
  from: number;
  to: number;
  why: string;
  /** Where the card is dealt from and where it flies back to, in screen coordinates. */
  deck: Rect;
  target: Rect;
}

const CARD_W = 150;
const CARD_H = 210;

/** Failed quit, full screen: the board steps back, the +25 card is dealt
 * into the center and flipped, then flies into the player's row. Tapping
 * anywhere skips to the end. Timings follow `penaltyTakeover()` in the mockup. */
export default function PenaltyTakeover({
  info,
  recede,
  onLand,
  onDone
}: {
  info: PenaltyInfo;
  /** 0–1: drives the board scaling down behind the veil. */
  recede: SharedValue<number>;
  onLand: () => void;
  onDone: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const cx = width / 2;
  const cy = height * 0.445;

  const veil = useSharedValue(0);
  const rule = useSharedValue(0);
  const card = useSharedValue(0);
  const ring = useSharedValue(0);
  const infoIn = useSharedValue(0);
  const [dealt, setDealt] = useState(false);
  const [score, setScore] = useState(info.from);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const landed = useRef(false);
  const finished = useRef(false);

  const deckX = info.deck.x + info.deck.width / 2 - cx;
  const deckY = info.deck.y + info.deck.height / 2 - cy;
  const rowX = info.target.x + info.target.width / 2 - cx - 26;
  const rowY = info.target.y + info.target.height / 2 - cy;
  const frames: Frame[] = [
    { at: 0, x: deckX, y: deckY, scale: 0.24 },
    { at: 0.45, x: deckX * 0.35, y: deckY * 0.35 - 30, scale: 0.8, rotateY: 100, rotate: -14 },
    { at: 0.8, x: 0, y: 6, scale: 1.04, rotateY: 180, rotate: -5 },
    { at: 1, x: 0, y: 0, scale: 1, rotateY: 180, rotate: -4 },
    { at: 1.85, x: rowX, y: rowY, scale: 0.22, rotateY: 180, rotate: -8 },
    { at: 2, x: rowX + 22, y: rowY, scale: 0.08, rotateY: 180, opacity: 0 }
  ];

  function land() {
    if (landed.current) return;
    landed.current = true;
    onLand();
  }

  function finish() {
    if (finished.current) return;
    finished.current = true;
    timers.current.forEach(clearTimeout);
    recede.value = withTiming(0, { duration: 600, easing: EASE.spring });
    land();
    onDone();
  }

  useEffect(() => {
    if (reduceMotion) {
      finish();
      return;
    }
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
    recede.value = withTiming(1, { duration: 600, easing: EASE.out });
    veil.value = withTiming(1, { duration: 500, easing: EASE.out });
    rule.value = withDelay(350, withTiming(1, { duration: 600, easing: EASE.out }));
    at(250, () => {
      setDealt(true);
      card.value = withTiming(1, { duration: 950, easing: EASE.deal });
    });
    at(1200, () => {
      haptic.warning();
      ring.value = withTiming(1, { duration: 750, easing: EASE.out });
      infoIn.value = withTiming(1, { duration: 500, easing: EASE.out });
    });
    at(1500, () => setScore(info.to));
    at(2850, () => {
      recede.value = withTiming(0, { duration: 600, easing: EASE.out });
      veil.value = withTiming(0, { duration: 500, easing: EASE.out });
      infoIn.value = withTiming(0, { duration: 400, easing: EASE.out });
      card.value = withTiming(2, { duration: 700, easing: EASE.fly });
    });
    at(3550, land);
    at(4150, finish);
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
    // The takeover plays once per mount; the board remounts it for each penalty.
  }, []);

  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value * 0.74 }));
  const topStyle = useAnimatedStyle(() => ({ opacity: veil.value, transform: [{ translateY: (1 - veil.value) * -8 }] }));
  const ruleStyle = useAnimatedStyle(() => ({ width: rule.value * 34 }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.value > 0 && ring.value < 1 ? 0.85 * (1 - ring.value) : 0,
    transform: [{ rotate: "-4deg" }, { scale: 1 + ring.value * 0.32 }]
  }));
  const infoStyle = useAnimatedStyle(() => ({ opacity: infoIn.value, transform: [{ translateY: (1 - infoIn.value) * 12 }] }));
  const hintStyle = useAnimatedStyle(() => ({ opacity: veil.value > 0.99 ? 1 : 0 }));

  return (
    <Pressable style={StyleSheet.absoluteFill} onPress={finish} accessibilityRole="button" accessibilityLabel={`Failed quit. ${info.name} takes 25. Tap to continue.`}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.veil, veilStyle]} />
      <Animated.View style={[styles.top, { top: cy - 201 }, topStyle]}>
        <Text style={styles.kicker}>FAILED QUIT</Text>
        <Animated.View style={[styles.rule, ruleStyle]} />
      </Animated.View>
      <Animated.View style={[styles.ring, { left: cx - CARD_W / 2, top: cy - CARD_H / 2 }, ringStyle]} />
      {dealt ? (
        <KeyframedCard
          progress={card}
          frames={frames}
          back={RED_BACK}
          face={PENALTY_CARD}
          width={CARD_W}
          style={{ left: cx - CARD_W / 2, top: cy - CARD_H / 2 }}
        />
      ) : null}
      <Animated.View style={[styles.info, { top: cy + 131 }, infoStyle]}>
        <View style={styles.who}>
          <Avatar name={info.name} seat={info.seat} />
          <Text style={styles.name}>{info.name}</Text>
        </View>
        <View style={styles.scoreRow}>
          <Text style={styles.from}>{info.from}</Text>
          <Text style={styles.arrow}>→</Text>
          <Odometer value={score} fontSize={34} fontFamily={FONTS.display} color={ACCENT.redSoft} letterSpacing={-1} />
        </View>
        <Text style={styles.why}>{info.why}</Text>
      </Animated.View>
      <Animated.Text style={[styles.hint, hintStyle]}>Tap to continue</Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  veil: { backgroundColor: "rgb(16,7,8)" },
  top: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  kicker: { fontFamily: FONTS.uiSemi, fontSize: 11, letterSpacing: 2.86, color: ACCENT.redSoft },
  rule: { height: 2, borderRadius: 1, backgroundColor: ACCENT.red, marginTop: 10 },
  ring: { position: "absolute", width: CARD_W, height: CARD_H, borderRadius: 12, borderWidth: 2, borderColor: ACCENT.red },
  info: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  who: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { color: "#fff", fontFamily: FONTS.uiSemi, fontSize: 15 },
  scoreRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 },
  from: { color: "rgba(255,255,255,0.4)", fontFamily: FONTS.display, fontSize: 24 },
  arrow: { color: "rgba(255,255,255,0.35)", fontFamily: FONTS.uiMedium, fontSize: 20 },
  why: { marginTop: 6, color: "rgba(255,255,255,0.55)", fontFamily: FONTS.ui, fontSize: 12.5 },
  hint: { position: "absolute", left: 0, right: 0, bottom: 44, textAlign: "center", color: "rgba(255,255,255,0.35)", fontFamily: FONTS.ui, fontSize: 11.5 }
});
