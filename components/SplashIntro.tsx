import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { SharedValue, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { EASE } from "@/lib/motion";
import { FELT, FONTS } from "@/lib/theme";
import PlayingCard, { GREEN_BACK, QUEEN_OF_HEARTS, RED_BACK } from "./PlayingCard";

const CARDS = [GREEN_BACK, RED_BACK, QUEEN_OF_HEARTS];
const OPEN = [
  [-46, 10, -16],
  [0, 0, -2],
  [46, 8, 13]
] as const;
const CARD_WIDTH = 70;

/** Plays after the native splash hides: the closed deck from splash.png fans
 * open, then the whole layer cross-fades away to reveal Home. */
export default function SplashIntro({ onDone }: { onDone: () => void }) {
  const fan = useSharedValue(0);
  const fade = useSharedValue(1);

  useEffect(() => {
    fan.value = withDelay(120, withTiming(1, { duration: 1000, easing: EASE.spring }));
    fade.value = withDelay(1500, withTiming(0, { duration: 250 }, (finished) => finished && runOnJS(onDone)()));
  }, [fan, fade, onDone]);

  const layer = useAnimatedStyle(() => ({ opacity: fade.value }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.layer, layer]} pointerEvents="none">
      <View style={styles.cards}>
        {CARDS.map((card, i) => (
          <FanCard key={i} index={i} card={card} fan={fan} />
        ))}
      </View>
      <Text style={styles.wordmark}>Quitto</Text>
    </Animated.View>
  );
}

function FanCard({ index, card, fan }: { index: number; card: (typeof CARDS)[number]; fan: SharedValue<number> }) {
  const [x, y, r] = OPEN[index];
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x * fan.value },
      { translateY: -index * (1 - fan.value) + y * fan.value },
      { rotate: `${r * fan.value}deg` }
    ]
  }));
  return (
    <Animated.View style={[styles.card, style]}>
      <PlayingCard card={card} width={CARD_WIDTH} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { backgroundColor: FELT.felt, alignItems: "center", justifyContent: "center", zIndex: 100 },
  cards: { width: 170, height: 140 },
  card: { position: "absolute", left: 50, top: 8 },
  wordmark: { marginTop: 18, fontFamily: FONTS.display, fontSize: 30, letterSpacing: -1.2, color: "#fff" }
});
