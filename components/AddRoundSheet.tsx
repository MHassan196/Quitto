import React, { useEffect, useMemo, useRef, useState } from "react";
import { Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import Animated, {
  FadeInDown,
  FadeOutUp,
  ZoomIn,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming
} from "react-native-reanimated";
import { firstName } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { EASE, EASE_FN, wait } from "@/lib/motion";
import { describeRound, ActivePlayer, RoundEntryInput } from "@/lib/scoring";
import { ACCENT, FONTS, SIZE, themedStyles, usePalette } from "@/lib/theme";
import PlayingCard, { PENALTY_CARD } from "./PlayingCard";
import { Avatar, Divider, Group, PressScale } from "./ui";
import { riseIn } from "./transitions";

interface AddRoundSheetProps {
  visible: boolean;
  onClose: () => void;
  roundNumber: number;
  activePlayers: ActivePlayer[];
  /** Seat (sort_order) per game_players id, so colors match the board. */
  seats: Record<string, number>;
  onSave: (entries: { gamePlayerId: string; handPoints: number; calledQuit: boolean }[]) => void;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "del", "0", "next"] as const;
const MAX_DIGITS = 3;
const CELL_W = 50;
const CELL_H = 34;
const QUIT_W = 58;
const QUIT_H = 28;
/** Right edge of the Quit toggles: row padding + cell + gap. */
const QUIT_RIGHT = 14 + CELL_W + 11;

type Verdict = "pending" | "ok" | "bad";

export default function AddRoundSheet({ visible, onClose, roundNumber, activePlayers, seats, onSave }: AddRoundSheetProps) {
  const s = useStyles();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { height: screenH, width: screenW } = useWindowDimensions();
  const keyWidth = (screenW - SIZE.pageX * 2 - 10) / 3;
  const reduceMotion = useReducedMotion();

  const [mounted, setMounted] = useState(visible);
  const [handPoints, setHandPoints] = useState<Record<string, string>>({});
  const [quitId, setQuitId] = useState<string | null>(null);
  const [focus, setFocus] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveWidth, setSaveWidth] = useState(0);
  const fullWidth = useSharedValue(0);

  const open = useSharedValue(0);
  const drag = useSharedValue(0);
  const ring = useSharedValue(0);
  const quitTop = useSharedValue(0);
  const quitShown = useSharedValue(0);
  const morph = useSharedValue(0);
  const okLayer = useSharedValue(0);
  const badLayer = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setHandPoints({});
      setQuitId(null);
      setFocus(0);
      setSaving(false);
      morph.value = 0;
      ring.value = 0;
      quitShown.value = 0;
      drag.value = 0;
      setMounted(true);
      open.value = withTiming(1, { duration: 550, easing: EASE.sheet });
    } else if (mounted) {
      open.value = withTiming(0, { duration: 450, easing: EASE.sheet }, (finished) => finished && runOnJS(setMounted)(false));
    }
  }, [visible, mounted, open, drag, ring, quitShown, morph]);

  const entries: RoundEntryInput[] = useMemo(
    () =>
      activePlayers.map((player) => ({
        gamePlayerId: player.id,
        handPoints: Number(handPoints[player.id] ?? ""),
        calledQuit: quitId === player.id
      })),
    [activePlayers, handPoints, quitId]
  );

  const allFilled = activePlayers.every((player) => (handPoints[player.id] ?? "") !== "");
  const preview = describeRound(activePlayers, entries);
  const verdict: Verdict = useMemo(() => {
    if (!allFilled) return "pending";
    const quitter = entries.find((e) => e.calledQuit);
    const min = Math.min(...entries.map((e) => e.handPoints));
    return quitter && quitter.handPoints > min ? "bad" : "ok";
  }, [allFilled, entries]);

  useEffect(() => {
    okLayer.value = withTiming(verdict === "ok" ? 1 : 0, { duration: 450, easing: EASE.out });
    badLayer.value = withTiming(verdict === "bad" ? 1 : 0, { duration: 450, easing: EASE.out });
  }, [verdict, okLayer, badLayer]);

  useEffect(() => {
    ring.value = reduceMotion ? focus * SIZE.row : withTiming(focus * SIZE.row, { duration: 450, easing: EASE.spring });
  }, [focus, reduceMotion, ring]);

  function toggleQuit(index: number, id: string) {
    haptic.selection();
    if (quitId === id) {
      setQuitId(null);
      quitShown.value = withTiming(0, { duration: 350, easing: EASE.spring });
      return;
    }
    const wasHidden = quitId === null;
    setQuitId(id);
    if (wasHidden) {
      quitTop.value = index * SIZE.row;
      quitShown.value = withTiming(1, { duration: 350, easing: EASE.spring });
    } else {
      quitTop.value = withTiming(index * SIZE.row, { duration: 500, easing: EASE.spring });
    }
  }

  function press(key: (typeof KEYS)[number]) {
    const player = activePlayers[focus];
    if (!player) return;
    if (key === "next") {
      const nextEmpty = activePlayers.findIndex((p, i) => i > focus && (handPoints[p.id] ?? "") === "");
      const firstEmpty = activePlayers.findIndex((p) => (handPoints[p.id] ?? "") === "");
      const target = focus + 1 < activePlayers.length ? focus + 1 : nextEmpty >= 0 ? nextEmpty : firstEmpty;
      if (target >= 0) setFocus(target);
      return;
    }
    setHandPoints((previous) => {
      const current = previous[player.id] ?? "";
      const nextValue = key === "del" ? current.slice(0, -1) : current.length >= MAX_DIGITS ? current : (current === "0" ? "" : current) + key;
      return { ...previous, [player.id]: nextValue };
    });
  }

  async function handleSave() {
    if (!allFilled || saving) return;
    setSaving(true);
    haptic.success();
    if (!reduceMotion) {
      morph.value = withTiming(1, { duration: 450, easing: EASE.spring });
      await wait(380);
    }
    onSave(entries.map((e) => ({ gamePlayerId: e.gamePlayerId, handPoints: e.handPoints, calledQuit: e.calledQuit })));
  }

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => {
        drag.value = Math.max(0, g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 1) {
          onCloseRef.current();
        } else {
          drag.value = withTiming(0, { duration: 350, easing: EASE.spring });
        }
      }
    })
  ).current;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const scrimStyle = useAnimatedStyle(() => ({ opacity: open.value }));
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - open.value) * screenH * 0.9 + drag.value }] }));
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ translateY: ring.value }] }));
  const quitStyle = useAnimatedStyle(() => ({
    opacity: quitShown.value,
    transform: [{ translateY: quitTop.value }, { scale: 0.5 + 0.5 * quitShown.value }]
  }));
  const okStyle = useAnimatedStyle(() => ({ opacity: okLayer.value }));
  const badStyle = useAnimatedStyle(() => ({ opacity: badLayer.value }));
  const saveStyle = useAnimatedStyle(() => ({
    width: interpolate(morph.value, [0, 1], [fullWidth.value, SIZE.button]),
    borderRadius: interpolate(morph.value, [0, 1], [SIZE.buttonRadius, SIZE.button / 2])
  }));

  const rowsMaxHeight = Math.max(SIZE.row * 2, screenH * 0.36);

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, s.scrim, scrimStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close Add Round" />
      </Animated.View>
      <Animated.View style={[s.sheet, { paddingBottom: 16 + insets.bottom }, sheetStyle]}>
        <View {...panResponder.panHandlers}>
          <View style={s.grab} />
          <View style={s.header}>
            <Text style={s.title}>Round {roundNumber}</Text>
            <Text style={s.hint}>Points left in hand</Text>
          </View>
        </View>

        <ScrollView style={{ maxHeight: rowsMaxHeight }} bounces={false} showsVerticalScrollIndicator={false}>
          <Group style={s.group}>
            {activePlayers.map((player, index) => {
              const value = handPoints[player.id] ?? "";
              return (
                <Animated.View key={player.id} entering={riseIn(160 + index * 40, 14)} style={s.row}>
                  {index > 0 ? <Divider /> : null}
                  <Avatar name={player.name} seat={seats[player.id] ?? index} />
                  <View style={s.rowText}>
                    <Text style={s.rowName} numberOfLines={1}>
                      {firstName(player.name)}
                    </Text>
                    <Text style={s.rowSub}>at {player.runningTotal}</Text>
                  </View>
                  <Pressable
                    onPress={() => toggleQuit(index, player.id)}
                    style={s.quit}
                    hitSlop={6}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: quitId === player.id }}
                    accessibilityLabel={`${player.name} called quit`}
                  >
                    <Feather name="flag" size={11} color={palette.ink3} />
                    <Text style={s.quitText}>Quit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setFocus(index)}
                    style={s.cell}
                    accessibilityLabel={`${player.name} hand points: ${value || "empty"}`}
                  >
                    {value ? (
                      <Animated.Text key={value} entering={reduceMotion ? undefined : ZoomIn.duration(400).easing(EASE_FN.spring)} style={s.cellText}>
                        {value}
                      </Animated.Text>
                    ) : null}
                  </Pressable>
                </Animated.View>
              );
            })}
            <Animated.View pointerEvents="none" style={[s.ring, ringStyle]} />
            <Animated.View pointerEvents="none" style={[s.quitOn, quitStyle]}>
              <Feather name="flag" size={11} color={palette.bg} />
              <Text style={[s.quitText, { color: palette.bg }]}>Quit</Text>
            </Animated.View>
          </Group>
        </ScrollView>

        <View style={s.verdict}>
          <Animated.View style={[StyleSheet.absoluteFill, s.verdictOk, okStyle]} />
          <Animated.View style={[StyleSheet.absoluteFill, s.verdictBad, badStyle]} />
          {verdict === "bad" ? (
            <PlayingCard card={PENALTY_CARD} width={20} flat />
          ) : (
            <View style={[s.dot, { backgroundColor: verdict === "ok" ? ACCENT.green : palette.ink3 }]} />
          )}
          <View style={s.verdictTextBox} accessibilityLiveRegion="polite">
            <Animated.View
              key={preview}
              entering={FadeInDown.duration(350).withInitialValues({ transform: [{ translateY: 6 }] })}
              exiting={FadeOutUp.duration(350)}
              style={s.verdictTextWrap}
            >
              <Text style={s.verdictText}>{preview}</Text>
            </Animated.View>
          </View>
        </View>

        <View style={s.keys}>
          {KEYS.map((key) => (
            <PressScale
              key={key}
              scale={0.93}
              onPress={() => press(key)}
              style={[s.key, { width: keyWidth }, (key === "del" || key === "next") && s.keyMuted]}
              accessibilityRole="button"
              accessibilityLabel={key === "del" ? "Delete" : key === "next" ? "Next player" : key}
            >
              {key === "del" ? (
                <Feather name="delete" size={16} color={palette.ink2} />
              ) : (
                <Text style={key === "next" ? s.keyWord : s.keyText}>{key === "next" ? "Next" : key}</Text>
              )}
            </PressScale>
          ))}
        </View>

        <View
          style={s.saveRow}
          onLayout={(event) => {
            fullWidth.value = event.nativeEvent.layout.width;
            setSaveWidth(event.nativeEvent.layout.width);
          }}
        >
          {saveWidth > 0 ? (
          <Pressable
            onPress={handleSave}
            disabled={!allFilled || saving}
            style={s.savePress}
            accessibilityRole="button"
            accessibilityLabel={`Save round ${roundNumber}`}
            accessibilityState={{ disabled: !allFilled }}
          >
            <Animated.View style={[s.save, allFilled ? s.saveOn : s.saveOff, saveStyle]}>
              {saving && !reduceMotion ? (
                <Animated.View entering={ZoomIn.duration(400).easing(EASE_FN.spring)}>
                  <Feather name="check" size={18} color={palette.bg} />
                </Animated.View>
              ) : (
                <>
                  <Feather name="check" size={15} color={allFilled ? palette.bg : palette.ink3} />
                  <Text style={[s.saveText, { color: allFilled ? palette.bg : palette.ink3 }]} numberOfLines={1}>
                    Save round {roundNumber}
                  </Text>
                </>
              )}
            </Animated.View>
          </Pressable>
          ) : null}
        </View>
      </Animated.View>
    </Modal>
  );
}

const useStyles = themedStyles((p) =>
  StyleSheet.create({
    scrim: { backgroundColor: p.scrim },
    sheet: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: p.bg,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingTop: 7,
      paddingHorizontal: SIZE.pageX
    },
    grab: { width: 36, height: 4.5, borderRadius: 3, backgroundColor: "rgba(127,127,127,0.3)", alignSelf: "center", marginBottom: 10 },
    header: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 2, paddingBottom: 10 },
    title: { fontFamily: FONTS.display, fontSize: 22, letterSpacing: -0.66, color: p.ink },
    hint: { fontFamily: FONTS.ui, fontSize: 11.5, color: p.ink3 },
    group: { marginHorizontal: 0 },
    row: { height: SIZE.row, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 14 },
    rowText: { flex: 1, minWidth: 0 },
    rowName: { fontFamily: FONTS.uiSemi, fontSize: 14.5, color: p.ink },
    rowSub: { fontFamily: FONTS.ui, fontSize: 11.5, color: p.ink3, marginTop: 1 },
    quit: {
      width: QUIT_W,
      height: QUIT_H,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: p.hair,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4
    },
    quitText: { fontFamily: FONTS.uiSemi, fontSize: 12, color: p.ink3 },
    quitOn: {
      position: "absolute",
      right: QUIT_RIGHT,
      top: (SIZE.row - QUIT_H) / 2,
      width: QUIT_W,
      height: QUIT_H,
      borderRadius: 8,
      backgroundColor: p.ink,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4
    },
    cell: { width: CELL_W, height: CELL_H, borderRadius: 9, backgroundColor: p.sf2, alignItems: "center", justifyContent: "center" },
    cellText: { fontFamily: FONTS.displayBold, fontSize: 18, color: p.ink },
    ring: {
      position: "absolute",
      right: 14,
      top: (SIZE.row - CELL_H) / 2,
      width: CELL_W,
      height: CELL_H,
      borderRadius: 9,
      borderWidth: 1.5,
      borderColor: p.ink
    },
    verdict: {
      marginVertical: 8,
      minHeight: 58,
      borderRadius: 12,
      paddingHorizontal: 11,
      paddingVertical: 9,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: p.sf2,
      overflow: "hidden"
    },
    verdictOk: { backgroundColor: p.scheme === "dark" ? "rgba(18,162,107,0.16)" : "#E3F1EA" },
    verdictBad: { backgroundColor: p.scheme === "dark" ? "rgba(229,72,77,0.16)" : "#F9E6E5" },
    dot: { width: 8, height: 8, borderRadius: 4 },
    verdictTextBox: { flex: 1, alignSelf: "stretch", justifyContent: "center", minHeight: 40 },
    verdictTextWrap: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, justifyContent: "center" },
    verdictText: { fontFamily: FONTS.ui, fontSize: 12.5, lineHeight: 17.5, color: p.ink2 },
    keys: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginBottom: 8 },
    key: {
      height: 38,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: p.sf,
      borderWidth: 1,
      borderColor: p.ring
    },
    keyMuted: { backgroundColor: "transparent", borderWidth: 0 },
    keyText: { fontFamily: FONTS.displaySemi, fontSize: 18, color: p.ink },
    keyWord: { fontFamily: FONTS.uiSemi, fontSize: 12.5, color: p.ink2 },
    saveRow: { height: SIZE.button },
    savePress: { width: "100%", alignItems: "center" },
    save: { height: SIZE.button, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, overflow: "hidden" },
    saveOn: { backgroundColor: p.ink },
    saveOff: { backgroundColor: p.sf2 },
    saveText: { fontFamily: FONTS.uiSemi, fontSize: 15 }
  })
);
