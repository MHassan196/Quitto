import React, { forwardRef, useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeInDown,
  FadeOutUp,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn
} from "react-native-reanimated";
import type { CaptionTone } from "@/lib/format";
import { EASE, EASE_FN } from "@/lib/motion";
import { ACCENT, FONTS, SIZE, themedStyles, usePalette } from "@/lib/theme";
import Odometer from "./Odometer";
import { Avatar, Crown, Divider } from "./ui";

/** A one-off row effect, replayed whenever `id` changes. */
export interface RowEffect {
  id: number;
  kind: "hit" | "snap" | "out";
}

interface PlayerBoardRowProps {
  name: string;
  seat: number;
  score: number;
  /** Text for the "last round" column, e.g. "+9", "0", "→70". */
  last: string;
  lastTone: "plain" | "zero" | "danger" | "snap";
  scoreTone: "plain" | "danger" | "snap";
  isLeader: boolean;
  caption: string;
  captionTone: CaptionTone;
  first: boolean;
  dimmed: boolean;
  effect: RowEffect | null;
}

/** One player row on the Game Board: avatar, name + caption, last-round delta and rolling score. */
const PlayerBoardRow = forwardRef<View, PlayerBoardRowProps>(function PlayerBoardRow(props, ref) {
  const { name, seat, score, last, lastTone, scoreTone, isLeader, caption, captionTone, first, dimmed, effect } = props;
  const s = useStyles();
  const palette = usePalette();
  const reduceMotion = useReducedMotion();
  const shake = useSharedValue(0);
  const flash = useSharedValue(0);
  const flashColor = effect?.kind === "snap" ? "rgba(242,165,22,0.16)" : "rgba(229,72,77,0.12)";
  const opacity = useSharedValue(dimmed ? 0.35 : 1);

  useEffect(() => {
    if (!effect || reduceMotion) return;
    flash.value = withSequence(withTiming(1, { duration: 120 }), withTiming(0, { duration: 900, easing: EASE.out }));
    if (effect.kind === "hit") {
      shake.value = withSequence(
        withTiming(-5, { duration: 100 }),
        withTiming(4, { duration: 100 }),
        withTiming(-3, { duration: 100 }),
        withTiming(1, { duration: 100 }),
        withTiming(0, { duration: 100 })
      );
    }
  }, [effect, reduceMotion, flash, shake]);

  useEffect(() => {
    opacity.value = withTiming(dimmed ? 0.35 : 1, { duration: 450 });
  }, [dimmed, opacity]);

  const rowStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: shake.value }],
    backgroundColor: interpolateColor(flash.value, [0, 1], ["rgba(0,0,0,0)", flashColor])
  }));

  const captionColor = captionTone === "danger" ? ACCENT.red : captionTone === "snap" ? palette.amberText : palette.ink3;
  const lastColor =
    lastTone === "zero" ? ACCENT.green : lastTone === "danger" ? ACCENT.red : lastTone === "snap" ? palette.amberText : palette.ink3;
  const scoreColor = scoreTone === "danger" ? ACCENT.red : scoreTone === "snap" ? ACCENT.amber : palette.ink;

  return (
    <View ref={ref} collapsable={false}>
    <Animated.View style={[s.row, rowStyle]}>
      {first ? null : <Divider />}
      <Avatar name={name} seat={seat} />
      <View style={s.main}>
        <View style={s.titleRow}>
          <Text style={s.name} numberOfLines={1}>
            {name}
          </Text>
          {isLeader ? (
            <Animated.View entering={reduceMotion ? undefined : ZoomIn.duration(550).easing(EASE_FN.spring)}>
              <Crown />
            </Animated.View>
          ) : null}
        </View>
        <View style={s.captionBox}>
          <Animated.Text
            key={caption}
            entering={FadeInDown.duration(350).withInitialValues({ transform: [{ translateY: 6 }] })}
            exiting={FadeOutUp.duration(350)}
            style={[s.caption, { color: captionColor }]}
            numberOfLines={1}
          >
            {caption}
          </Animated.Text>
        </View>
      </View>
      <Animated.Text
        key={`last-${last}`}
        entering={FadeInDown.duration(400).withInitialValues({ transform: [{ translateY: 5 }] })}
        style={[s.last, { color: lastColor }]}
      >
        {last}
      </Animated.Text>
      <View style={s.score}>
        <Odometer value={score} fontSize={22} fontFamily={FONTS.displayBold} color={scoreColor} letterSpacing={-0.66} />
      </View>
    </Animated.View>
    </View>
  );
});

export default PlayerBoardRow;

const useStyles = themedStyles((p) =>
  StyleSheet.create({
    row: { height: SIZE.row, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 14, overflow: "hidden" },
    main: { flex: 1, minWidth: 0 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 5 },
    name: { flexShrink: 1, fontFamily: FONTS.uiSemi, fontSize: 14.5, color: p.ink },
    captionBox: { height: 15, marginTop: 1, overflow: "hidden" },
    caption: { position: "absolute", left: 0, top: 0, fontFamily: FONTS.ui, fontSize: 11.5 },
    last: { minWidth: 28, textAlign: "right", fontFamily: FONTS.uiSemi, fontSize: 12 },
    score: { minWidth: 44, alignItems: "flex-end" }
  })
);
