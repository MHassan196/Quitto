import React, { forwardRef, useEffect, useRef, useState } from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming
} from "react-native-reanimated";
import Svg, { Line } from "react-native-svg";
import { initials, laneProgress } from "@/lib/format";
import { EASE } from "@/lib/motion";
import { ACCENT, FELT, FONTS, SIZE, seatColor } from "@/lib/theme";
import { ELIMINATION_THRESHOLD, SNAP_BACK_VALUE } from "@/lib/scoring";
import PlayingCard, { CARD_RATIO, CardSpec, GREEN_BACK } from "./PlayingCard";

/** The green "table" surface with its inner hairline border. */
export function FeltPanel({
  children,
  style,
  radius = SIZE.feltRadius
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
}) {
  return (
    <View style={[styles.felt, { borderRadius: radius }, style]}>
      <View pointerEvents="none" style={[styles.feltLine, { borderRadius: radius - 4 }]} />
      {children}
    </View>
  );
}

export interface LaneEntry {
  id: string;
  name: string;
  seat: number;
  value: number;
  out: boolean;
}

const LANE_HEIGHT = 16;
const MARKER = 18;

/** Race-to-100 lanes: one colored marker per player, a dashed 70 line and a solid 100 finish. */
export function Lanes({
  lanes,
  pulseKey = 0,
  raceIn = false
}: {
  lanes: LaneEntry[];
  /** Change this to pulse the finish line amber (exactly-100 bounce). */
  pulseKey?: number;
  /** Markers start at 0 and race to their scores one after another. */
  raceIn?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const height = lanes.length * LANE_HEIGHT;
  const names = lanes.map((lane) => lane.name);
  const snapX = width * (SNAP_BACK_VALUE / ELIMINATION_THRESHOLD);

  return (
    <View style={styles.lanes}>
      <View style={{ height }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 ? (
          <>
            <Guide x={snapX} height={height} dashed label="70" />
            <Guide x={width} height={height} label="100" pulseKey={pulseKey} />
            {lanes.map((lane, index) => (
              <Lane key={lane.id} lane={lane} peers={names} width={width} delay={raceIn ? index * 80 : 0} raceIn={raceIn} />
            ))}
          </>
        ) : null}
      </View>
    </View>
  );
}

function Guide({ x, height, dashed, label, pulseKey }: { x: number; height: number; dashed?: boolean; label: string; pulseKey?: number }) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduceMotion || pulseKey === undefined) return;
    pulse.value = 0;
    pulse.value = withTiming(1, { duration: 800, easing: EASE.out });
  }, [pulseKey, reduceMotion, pulse]);

  const ring = useAnimatedStyle(() => ({
    opacity: pulse.value > 0 && pulse.value < 1 ? 1 - pulse.value : 0,
    transform: [{ scale: 0.3 + pulse.value * 1.9 }]
  }));

  const top = -3;
  const lineHeight = height + 3;
  return (
    <View pointerEvents="none" style={[styles.guide, { left: x - 1, top, height: lineHeight + 14 }]}>
      <Svg width={2} height={lineHeight}>
        <Line
          x1={1}
          y1={0}
          x2={1}
          y2={lineHeight}
          stroke={dashed ? "rgba(233,241,236,0.28)" : "rgba(233,241,236,0.7)"}
          strokeWidth={dashed ? 1 : 2}
          strokeDasharray={dashed ? [3, 3] : undefined}
        />
      </Svg>
      <Text style={styles.guideLabel} allowFontScaling={false}>
        {label}
      </Text>
      {pulseKey !== undefined ? <Animated.View style={[styles.pulse, { top: lineHeight / 2 - 12 }, ring]} /> : null}
    </View>
  );
}

function Lane({ lane, peers, width, delay, raceIn }: { lane: LaneEntry; peers: string[]; width: number; delay: number; raceIn: boolean }) {
  const reduceMotion = useReducedMotion();
  const target = laneProgress(lane.value);
  const progress = useSharedValue(raceIn && !reduceMotion ? 0 : target);
  const trail = useSharedValue(0);
  const previous = useRef(lane.value);
  const firstRun = useRef(true);
  const color = seatColor(lane.seat);

  useEffect(() => {
    const from = previous.current;
    const isFirst = firstRun.current;
    previous.current = lane.value;
    firstRun.current = false;
    if (reduceMotion) {
      progress.value = target;
      return;
    }
    const bounced = from === ELIMINATION_THRESHOLD && lane.value === SNAP_BACK_VALUE;
    if (bounced) {
      trail.value = 1;
      trail.value = withTiming(0, { duration: 900, easing: EASE.out });
      progress.value = withTiming(target, { duration: 900, easing: EASE.spring });
      return;
    }
    const race = withTiming(target, { duration: 800, easing: EASE.out });
    progress.value = isFirst && raceIn ? withDelay(delay, race) : race;
  }, [target, lane.value, reduceMotion, raceIn, delay, progress, trail]);

  const fill = useAnimatedStyle(() => ({ width: progress.value * width }));
  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: progress.value * width - MARKER / 2 }] }));
  const trailStyle = useAnimatedStyle(() => ({
    left: width * (SNAP_BACK_VALUE / ELIMINATION_THRESHOLD),
    width: trail.value * width * (1 - SNAP_BACK_VALUE / ELIMINATION_THRESHOLD),
    opacity: trail.value * 0.9
  }));

  return (
    <View style={[styles.lane, lane.out && styles.laneOut]}>
      <View style={styles.laneTrack} />
      <Animated.View style={[styles.laneFill, { backgroundColor: color }, fill]} />
      <Animated.View style={[styles.trail, trailStyle]} />
      <Animated.View style={[styles.marker, { backgroundColor: color }, marker]}>
        <Text style={styles.markerText} allowFontScaling={false}>
          {initials(lane.name, peers)}
        </Text>
      </Animated.View>
    </View>
  );
}

/** A small squared-up deck of face-down cards. */
export const Deck = forwardRef<View, { width?: number; card?: CardSpec }>(function Deck({ width = 36, card = GREEN_BACK }, ref) {
  return (
    <View ref={ref} collapsable={false} style={{ width: width + 3, height: width * CARD_RATIO + 4 }}>
      {[0, 1, 2, 3].map((i) => (
        <PlayingCard
          key={i}
          card={card}
          width={width}
          flat={i < 3}
          style={{ position: "absolute", top: (3 - i) * 1.2, left: (3 - i) * 0.8 }}
        />
      ))}
    </View>
  );
});

const MUCK_ANGLES = [-24, 12, -8, 20, -16, 6];

/** Folded cards lying beside the deck: two per eliminated player. */
export const Muck = forwardRef<View, { count: number }>(function Muck({ count }, ref) {
  return (
    <View ref={ref} collapsable={false} style={styles.muck}>
      {Array.from({ length: Math.min(count, MUCK_ANGLES.length) }).map((_, i) => (
        <PlayingCard
          key={i}
          card={GREEN_BACK}
          width={30}
          style={{ position: "absolute", left: (i % 2) * 6, top: (i % 2) * 4, transform: [{ rotate: `${MUCK_ANGLES[i]}deg` }] }}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  felt: { backgroundColor: FELT.felt, marginHorizontal: SIZE.pageX, paddingTop: 12, paddingHorizontal: 14, paddingBottom: 8 },
  feltLine: { position: "absolute", top: 5, left: 5, right: 5, bottom: 5, borderWidth: 1, borderColor: FELT.line },
  lanes: { marginTop: 4, paddingRight: 8, paddingBottom: 16 },
  lane: { height: LANE_HEIGHT, justifyContent: "center" },
  laneOut: { opacity: 0.3 },
  laneTrack: { position: "absolute", left: 0, right: 0, top: LANE_HEIGHT / 2, height: 1, backgroundColor: FELT.line },
  laneFill: { position: "absolute", left: 0, top: LANE_HEIGHT / 2 - 0.5, height: 2, borderRadius: 1, opacity: 0.55 },
  trail: { position: "absolute", top: LANE_HEIGHT / 2 - 1, height: 2, borderRadius: 2, backgroundColor: ACCENT.amber },
  marker: {
    position: "absolute",
    left: 0,
    top: LANE_HEIGHT / 2 - MARKER / 2,
    width: MARKER,
    height: MARKER,
    borderRadius: MARKER / 2,
    borderWidth: 2,
    borderColor: FELT.felt,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2
  },
  markerText: { color: "#fff", fontSize: 7, fontFamily: FONTS.uiBold },
  guide: { position: "absolute", width: 2, alignItems: "center", overflow: "visible" },
  guideLabel: { position: "absolute", bottom: 0, width: 30, textAlign: "center", fontSize: 9, fontFamily: FONTS.uiSemi, color: FELT.mute },
  pulse: { position: "absolute", left: -11, width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: ACCENT.amber },
  muck: { width: 40, height: 50 }
});

