import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Feather } from "@expo/vector-icons";
import { ringProgress, ringColor } from "@/lib/format";
import { COLORS, FONT_FAMILIES } from "@/lib/theme";

interface PlayerRingProps {
  runningTotal: number;
  isEliminated: boolean;
  size?: number;
}

export default function PlayerRing({ runningTotal, isEliminated, size = 50 }: PlayerRingProps) {
  const strokeWidth = 5;
  const radius = size / 2 - strokeWidth;
  const circumference = 2 * Math.PI * radius;
  const progress = ringProgress(runningTotal);
  const offset = circumference * (1 - progress);
  const color = ringColor(runningTotal, isEliminated);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} style={styles.svg}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={COLORS.surfaceRaised} strokeWidth={strokeWidth} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={isEliminated ? 0 : offset}
          strokeLinecap="round"
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      {isEliminated ? (
        <Feather name="x" size={size * 0.3} color={color} />
      ) : (
        <Text style={[styles.value, { fontSize: size * 0.3 }]} numberOfLines={1}>
          {runningTotal}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center"
  },
  svg: {
    position: "absolute"
  },
  value: {
    fontFamily: FONT_FAMILIES.mono,
    color: COLORS.ivory
  }
});
