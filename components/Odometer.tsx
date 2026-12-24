import React, { memo, useEffect } from "react";
import { StyleSheet, Text, TextStyle, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { EASE } from "@/lib/motion";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const MIN_SLOTS = 3;

interface OdometerProps {
  value: number;
  fontSize: number;
  fontFamily: string;
  color: string;
  letterSpacing?: number;
}

/** A rolling-digit counter: each digit is a 0–9 column that slides to its
 * value, and unused leading slots collapse to zero width. */
function Odometer({ value, fontSize, fontFamily, color, letterSpacing = 0 }: OdometerProps) {
  const text = String(Math.max(0, Math.round(value)));
  const slots = Math.max(MIN_SLOTS, text.length);
  const padded = text.padStart(slots, "0");
  const lineHeight = Math.round(fontSize * 1.1);
  const digitWidth = fontSize * 0.62 + letterSpacing;
  const textStyle: TextStyle = { fontSize, fontFamily, color, lineHeight, height: lineHeight, textAlign: "center", width: digitWidth };

  return (
    <View style={[styles.row, { height: lineHeight }]} accessible accessibilityLabel={text}>
      {Array.from(padded).map((digit, index) => (
        <Slot
          key={slots - index}
          digit={Number(digit)}
          hidden={index < slots - text.length}
          lineHeight={lineHeight}
          width={digitWidth}
          textStyle={textStyle}
        />
      ))}
    </View>
  );
}

function Slot({
  digit,
  hidden,
  lineHeight,
  width,
  textStyle
}: {
  digit: number;
  hidden: boolean;
  lineHeight: number;
  width: number;
  textStyle: TextStyle;
}) {
  const reduceMotion = useReducedMotion();
  const offset = useSharedValue(-digit * lineHeight);
  const visible = useSharedValue(hidden ? 0 : 1);

  useEffect(() => {
    offset.value = reduceMotion ? -digit * lineHeight : withTiming(-digit * lineHeight, { duration: 700, easing: EASE.out });
  }, [digit, lineHeight, reduceMotion, offset]);

  useEffect(() => {
    visible.value = reduceMotion ? (hidden ? 0 : 1) : withTiming(hidden ? 0 : 1, { duration: 500, easing: EASE.out });
  }, [hidden, reduceMotion, visible]);

  const slotStyle = useAnimatedStyle(() => ({ width: visible.value * width, opacity: visible.value }));
  const columnStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));

  return (
    <Animated.View style={[styles.slot, { height: lineHeight }, slotStyle]}>
      <Animated.View style={columnStyle}>
        {DIGITS.map((d) => (
          <Text key={d} style={textStyle} allowFontScaling={false}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", overflow: "hidden" },
  slot: { overflow: "hidden" }
});

export default memo(Odometer);
