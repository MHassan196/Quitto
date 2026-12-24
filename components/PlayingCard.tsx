import React, { memo } from "react";
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, Rect, Stop, Text } from "react-native-svg";
import { FONTS } from "@/lib/theme";

export type Suit = "h" | "d" | "s" | "c";
export type CardSpec = { kind: "face"; rank: string; suit: Suit } | { kind: "back"; color: "g" | "r" };

export const ACE_OF_SPADES: CardSpec = { kind: "face", rank: "A", suit: "s" };
export const QUEEN_OF_HEARTS: CardSpec = { kind: "face", rank: "Q", suit: "h" };
export const PENALTY_CARD: CardSpec = { kind: "face", rank: "25", suit: "d" };
export const GREEN_BACK: CardSpec = { kind: "back", color: "g" };
export const RED_BACK: CardSpec = { kind: "back", color: "r" };

/** Cards are drawn on a 250×350 canvas and scaled to `width`. */
export const CARD_RATIO = 350 / 250;

const RED = "#C1121F";
const BLACK = "#111214";
const BACKS = {
  g: { field: "#0F3E2F", line: "#2C6B55", dot: "#3F8A6E", accent: "#BFE0D2" },
  r: { field: "#8C1D2A", line: "#B2404C", dot: "#C9606A", accent: "#E9B7BC" }
} as const;

function SuitShape({ suit }: { suit: Suit }) {
  switch (suit) {
    case "h":
      return <Path d="M50 90C22 66 4 50 4 31 4 17 15 7 28 7c10 0 18 6 22 15 4-9 12-15 22-15 13 0 24 10 24 24 0 19-18 35-46 59z" />;
    case "d":
      return <Path d="M50 3c11 17 23 32 38 47-15 15-27 30-38 47C39 80 27 65 12 50 27 35 39 20 50 3z" />;
    case "s":
      return (
        <Path d="M50 5C40 24 6 39 6 62c0 14 11 22 23 22 8 0 14-4 17-9-1 9-5 15-13 20h34c-8-5-12-11-13-20 3 5 9 9 17 9 12 0 23-8 23-22C94 39 60 24 50 5z" />
      );
    case "c":
      return (
        <>
          <Circle cx="50" cy="27" r="19" />
          <Circle cx="27" cy="58" r="19" />
          <Circle cx="73" cy="58" r="19" />
          <Circle cx="50" cy="50" r="10" />
          <Path d="M46 56c0 17-4 29-13 39h34c-9-10-13-22-13-39z" />
        </>
      );
  }
}

function Pip({ suit, x, y, size, color, flip }: { suit: Suit; x: number; y: number; size: number; color: string; flip?: boolean }) {
  return (
    <G transform={`translate(${x} ${y}) ${flip ? "rotate(180)" : ""} scale(${size / 100}) translate(-50 -50)`} fill={color}>
      <SuitShape suit={suit} />
    </G>
  );
}

function Paper() {
  return (
    <>
      <Defs>
        <LinearGradient id="paper" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFFEFB" />
          <Stop offset="1" stopColor="#F3F0E8" />
        </LinearGradient>
      </Defs>
      <Rect x={0.5} y={0.5} width={249} height={349} rx={14} fill="url(#paper)" stroke="rgba(0,0,0,0.14)" />
    </>
  );
}

function Face({ rank, suit }: { rank: string; suit: Suit }) {
  const color = suit === "h" || suit === "d" ? RED : BLACK;
  const corner = (
    <>
      <Text
        x={24}
        y={54}
        textAnchor="middle"
        fontFamily={FONTS.cardIndex}
        fontSize={rank.length > 1 ? 34 : 46}
        letterSpacing={-2}
        fill={color}
      >
        {rank}
      </Text>
      <Pip suit={suit} x={24} y={76} size={26} color={color} />
    </>
  );

  let center: React.ReactNode;
  if (rank === "A") {
    center = <Pip suit={suit} x={125} y={175} size={120} color={color} />;
  } else if (rank === "Q") {
    center = (
      <>
        <Rect x={52} y={64} width={146} height={222} rx={6} fill="none" stroke={color} strokeOpacity={0.35} strokeWidth={2} />
        <Text x={125} y={214} textAnchor="middle" fontFamily={FONTS.cardCenter} fontSize={128} fill={color}>
          Q
        </Text>
        <Pip suit={suit} x={125} y={104} size={40} color={color} />
        <Pip suit={suit} x={125} y={246} size={40} color={color} flip />
      </>
    );
  } else {
    center = (
      <>
        <Text x={125} y={200} textAnchor="middle" fontFamily={FONTS.cardCenter} fontSize={92} letterSpacing={-3} fill={color}>
          {`+${rank}`}
        </Text>
        <Pip suit={suit} x={125} y={96} size={38} color={color} />
        <Pip suit={suit} x={125} y={256} size={38} color={color} flip />
      </>
    );
  }

  return (
    <>
      <Paper />
      {corner}
      <G transform="rotate(180 125 175)">{corner}</G>
      {center}
    </>
  );
}

function Back({ color }: { color: "g" | "r" }) {
  const c = BACKS[color];
  return (
    <>
      <Defs>
        <Pattern id="lattice" width={9} height={9} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <Rect width={9} height={9} fill={c.field} />
          <Path d="M0 0H9M0 0V9" stroke={c.line} strokeWidth={1} />
          <Circle cx={4.5} cy={4.5} r={0.9} fill={c.dot} />
        </Pattern>
        <LinearGradient id="sheen" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#fff" stopOpacity={0.22} />
          <Stop offset="0.45" stopColor="#fff" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Paper />
      <Rect x={13} y={13} width={224} height={324} rx={8} fill="url(#lattice)" />
      <Rect x={21} y={21} width={208} height={308} rx={5} fill="none" stroke={c.accent} strokeOpacity={0.55} strokeWidth={1.5} />
      <Rect x={25} y={25} width={200} height={300} rx={4} fill="none" stroke={c.accent} strokeOpacity={0.3} />
      <Ellipse cx={125} cy={175} rx={46} ry={58} fill={c.field} stroke={c.accent} strokeOpacity={0.6} strokeWidth={1.5} />
      <Ellipse cx={125} cy={175} rx={39} ry={51} fill="none" stroke={c.accent} strokeOpacity={0.35} />
      <Text x={125} y={196} textAnchor="middle" fontFamily={FONTS.cardCenter} fontSize={60} fill={c.accent} fillOpacity={0.85}>
        Q
      </Text>
      <Rect x={13} y={13} width={224} height={324} rx={8} fill="url(#sheen)" />
    </>
  );
}

interface PlayingCardProps {
  card: CardSpec;
  width: number;
  /** A tight shadow for cards lying in a stack instead of the full lift. */
  flat?: boolean;
  style?: StyleProp<ViewStyle>;
}

function PlayingCard({ card, width, flat, style }: PlayingCardProps) {
  const height = width * CARD_RATIO;
  return (
    <View
      style={[styles.card, { width, height, borderRadius: width * 0.056 }, flat ? styles.flat : liftShadow(width), style]}
      pointerEvents="none"
    >
      <Svg width={width} height={height} viewBox="0 0 250 350">
        {card.kind === "back" ? <Back color={card.color} /> : <Face rank={card.rank} suit={card.suit} />}
      </Svg>
    </View>
  );
}

/** React Native 0.74 has one shadow per view, so the mockup's four layered
 * shadows collapse into one that scales with the card. */
function liftShadow(width: number): ViewStyle {
  return {
    shadowColor: "#000",
    shadowOpacity: 0.32,
    shadowRadius: Math.max(1.5, width * 0.07),
    shadowOffset: { width: 0, height: Math.max(1, width * 0.05) },
    elevation: Platform.OS === "android" ? Math.min(12, Math.max(2, Math.round(width / 14))) : 0
  };
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#F6F3EC"
  },
  flat: {
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 1.5,
    shadowOffset: { width: 0, height: 0.5 },
    elevation: 1
  }
});

export default memo(PlayingCard);
