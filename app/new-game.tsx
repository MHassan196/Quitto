import React, { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import Animated, {
  Easing,
  LayoutAnimationConfig,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming
} from "react-native-reanimated";
import { listPlayers } from "@/db/players";
import { createGame } from "@/db/games";
import { haptic } from "@/lib/haptics";
import { EASE } from "@/lib/motion";
import { FELT, FONTS, SIZE, themedStyles, usePalette } from "@/lib/theme";
import Odometer from "@/components/Odometer";
import PlayingCard, { GREEN_BACK } from "@/components/PlayingCard";
import { Avatar, Button, Divider, Group, IconButton, NavBar, Peers, PressScale, SectionLabel, useLift } from "@/components/ui";
import { glide, growIn, slideOutCollapse } from "@/components/transitions";

const OVAL_W = 250;
const OVAL_H = 150;
const SEAT_RX = 107;
const SEAT_RY = 62;
const ARC_EASE = Easing.bezier(0.34, 1.2, 0.5, 1);
/** Time between avatars arriving at their seats on a rematch (90ms stagger + 200ms flight overlap). */
const REMATCH_STAGGER = 290;
/** Half the size of a seated avatar including its 2pt ring. */
const SEAT_HALF = (SIZE.avatar + 4) / 2;

function seatPosition(index: number, count: number) {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
  return { x: OVAL_W / 2 + SEAT_RX * Math.cos(angle), y: OVAL_H / 2 + SEAT_RY * Math.sin(angle) };
}

export default function NewGameScreen() {
  const router = useRouter();
  const s = useStyles();
  const palette = usePalette();
  const lift = useLift();
  const reduceMotion = useReducedMotion();
  const params = useLocalSearchParams<{ prefill?: string }>();
  const addField = useRef<TextInput>(null);

  const quickAddPlayers = useMemo(() => listPlayers(), []);
  const prefill = useMemo(() => (params.prefill ? params.prefill.split("|").filter(Boolean) : []), [params.prefill]);
  const isRematch = prefill.length > 0;

  const [gameName, setGameName] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [nameFocused, setNameFocused] = useState(false);
  const [addFocused, setAddFocused] = useState(false);
  const [roster, setRoster] = useState<string[]>(prefill);
  const [seatedCount, setSeatedCount] = useState(isRematch && !reduceMotion ? 0 : prefill.length);

  // On a rematch the seat counter rolls up as each avatar lands.
  useEffect(() => {
    if (!isRematch || reduceMotion) return;
    const timers = prefill.map((_, k) => setTimeout(() => setSeatedCount(k + 1), 500 + k * REMATCH_STAGGER));
    return () => timers.forEach(clearTimeout);
  }, [isRematch, prefill, reduceMotion]);

  // Seats on the first render are the rematch players (they arc in); seats
  // added later pop in.
  const firstRender = useRef(true);
  useEffect(() => {
    firstRender.current = false;
  }, []);

  const shownCount = isRematch && seatedCount < prefill.length ? seatedCount : roster.length;

  function addPlayer(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (roster.some((entry) => entry.toLowerCase() === trimmed.toLowerCase())) return;
    haptic.light();
    setRoster((previous) => [...previous, trimmed]);
    setNameInput("");
  }

  function removePlayer(name: string) {
    setRoster((previous) => previous.filter((entry) => entry !== name));
  }

  function handleStart() {
    if (roster.length < 2) return;
    const gameId = createGame(gameName, roster);
    router.replace(`/game/${gameId}`);
  }

  const availableQuickAdd = quickAddPlayers.filter(
    (player) => !roster.some((entry) => entry.toLowerCase() === player.name.toLowerCase())
  );

  const seatCount = roster.length < 8 ? Math.max(4, roster.length + 1) : roster.length;

  return (
    <Peers names={[...roster, ...availableQuickAdd.map((player) => player.name)]}>
      <SafeAreaView style={s.safeArea}>
        <NavBar left={<IconButton icon="x" label="Close" onPress={() => router.back()} />} title="New game" />

        <ScrollView contentContainerStyle={s.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={s.pad}>
            <TextInput
              value={gameName}
              onChangeText={setGameName}
              onFocus={() => setNameFocused(true)}
              onBlur={() => setNameFocused(false)}
              placeholder="Game name (optional)"
              placeholderTextColor={palette.ink3}
              style={[s.nameField, nameFocused && s.fieldFocused]}
              accessibilityLabel="Game name"
            />
          </View>

          <View style={s.oval}>
            <View style={s.table}>
              <View style={s.tableLine} />
            </View>
            <View style={s.center} pointerEvents="none">
              <PlayingCard card={GREEN_BACK} width={24} style={{ transform: [{ rotate: "-6deg" }] }} />
              <View>
                <Odometer value={shownCount} fontSize={22} fontFamily={FONTS.display} color={FELT.text} />
                <Text style={s.seatedLabel}>SEATED</Text>
              </View>
            </View>
            {Array.from({ length: seatCount }).map((_, index) => {
              const name = roster[index];
              const { x, y } = seatPosition(index, seatCount);
              if (!name) {
                return <EmptySeat key={`empty-${index}`} x={x} y={y} onPress={() => addField.current?.focus()} />;
              }
              return (
                <Seat
                  key={name}
                  name={name}
                  seat={index}
                  x={x}
                  y={y}
                  arrival={firstRender.current ? "arc" : "pop"}
                  order={index}
                />
              );
            })}
          </View>

          <View style={[s.pad, s.addRow]}>
            <TextInput
              ref={addField}
              value={nameInput}
              onChangeText={setNameInput}
              onSubmitEditing={() => addPlayer(nameInput)}
              onFocus={() => setAddFocused(true)}
              onBlur={() => setAddFocused(false)}
              blurOnSubmit={false}
              placeholder="Player name"
              placeholderTextColor={palette.ink3}
              returnKeyType="done"
              style={[s.field, addFocused && s.fieldFocused]}
              accessibilityLabel="Player name"
            />
            <PressScale onPress={() => addPlayer(nameInput)} style={s.addButton} accessibilityRole="button" accessibilityLabel="Add player" silent>
              <Feather name="plus" size={16} color={palette.bg} />
            </PressScale>
          </View>

          {availableQuickAdd.length > 0 ? (
            <>
              <SectionLabel left="Regulars" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pills} keyboardShouldPersistTaps="handled">
                {availableQuickAdd.map((player, index) => (
                  <PressScale key={player.id} onPress={() => addPlayer(player.name)} style={s.pill} accessibilityRole="button" accessibilityLabel={`Add ${player.name}`} silent>
                    <Avatar name={player.name} seat={roster.length + index} size="xs" />
                    <Text style={s.pillText}>{player.name}</Text>
                  </PressScale>
                ))}
              </ScrollView>
            </>
          ) : null}

          <SectionLabel left="At the table" right={<Odometer value={roster.length} fontSize={11} fontFamily={FONTS.uiSemi} color={palette.ink3} />} />
          {roster.length === 0 ? <Text style={s.helper}>Add at least 2 players to start.</Text> : null}
          {roster.length > 0 ? (
            <Group>
              <LayoutAnimationConfig skipEntering>
                {roster.map((name, index) => (
                  <Animated.View key={name} entering={growIn} exiting={slideOutCollapse} layout={glide}>
                    <View style={s.row}>
                      {index > 0 ? <Divider /> : null}
                      <PopIn>
                        <Avatar name={name} seat={index} />
                      </PopIn>
                      <Text style={s.rowName} numberOfLines={1}>
                        {name}
                      </Text>
                      <IconButton icon="x" label={`Remove ${name}`} color={palette.ink3} onPress={() => removePlayer(name)} />
                    </View>
                  </Animated.View>
                ))}
              </LayoutAnimationConfig>
            </Group>
          ) : null}
        </ScrollView>

        <View style={s.dock}>
          <Button label="Start game" onPress={handleStart} disabled={roster.length < 2} style={[s.dockButton, roster.length >= 2 && lift]} />
        </View>
      </SafeAreaView>
    </Peers>
  );
}

function PopIn({ children }: { children: React.ReactNode }) {
  return <Animated.View entering={popIn}>{children}</Animated.View>;
}

function popIn() {
  "worklet";
  return {
    initialValues: { opacity: 0, transform: [{ scale: 0.3 }] },
    animations: {
      opacity: withTiming(1, { duration: 300 }),
      transform: [{ scale: withTiming(1, { duration: 550, easing: EASE.spring }) }]
    }
  };
}

function Seat({
  name,
  seat,
  x,
  y,
  arrival,
  order
}: {
  name: string;
  seat: number;
  x: number;
  y: number;
  arrival: "arc" | "pop";
  order: number;
}) {
  const s = useStyles();
  const palette = usePalette();
  const reduceMotion = useReducedMotion();
  const posX = useSharedValue(x);
  const posY = useSharedValue(y);
  const flight = useSharedValue(arrival === "arc" && !reduceMotion ? 0 : 1);
  const pop = useSharedValue(arrival === "pop" && !reduceMotion ? 0 : 1);
  // Where an arriving avatar starts: below the table, spread by seat order.
  const startDx = OVAL_W / 2 - x + (order - 1.5) * 40;
  const startDy = 210 - y;

  // Arrivals only start from their initial values, so re-runs are no-ops.
  useEffect(() => {
    if (flight.value < 1) flight.value = withDelay(order * REMATCH_STAGGER, withTiming(1, { duration: 650, easing: ARC_EASE }));
    if (pop.value < 1) pop.value = withTiming(1, { duration: 550, easing: EASE.spring });
  }, [flight, pop, order]);

  useEffect(() => {
    posX.value = reduceMotion ? x : withTiming(x, { duration: 450, easing: EASE.spring });
    posY.value = reduceMotion ? y : withTiming(y, { duration: 450, easing: EASE.spring });
  }, [x, y, reduceMotion, posX, posY]);

  const style = useAnimatedStyle(() => {
    const t = flight.value;
    const dx = interpolate(t, [0, 0.55, 1], [startDx, startDx * 0.4, 0]);
    const dy = interpolate(t, [0, 0.55, 1], [startDy, startDy * 0.4 - 40, 0]);
    const flightScale = interpolate(t, [0, 0.55, 1], [0.6, 1.1, 1]);
    return {
      opacity: Math.min(1, t / 0.55) * Math.min(1, pop.value * 2),
      transform: [
        { translateX: posX.value - SEAT_HALF + dx },
        { translateY: posY.value - SEAT_HALF + dy },
        { scale: flightScale * (0.3 + 0.7 * pop.value) }
      ]
    };
  });

  return (
    <Animated.View style={[s.seat, style]} accessibilityLabel={`${name}, seat ${seat + 1}`}>
      <Avatar name={name} seat={seat} ringColor={palette.bg} />
    </Animated.View>
  );
}

function EmptySeat({ x, y, onPress }: { x: number; y: number; onPress: () => void }) {
  const s = useStyles();
  const palette = usePalette();
  return (
    <View style={[s.seat, { transform: [{ translateX: x - SEAT_HALF }, { translateY: y - SEAT_HALF }] }]}>
      <PressScale onPress={onPress} style={s.emptySeat} accessibilityRole="button" accessibilityLabel="Add a player" silent>
        <Feather name="plus" size={14} color={palette.ink3} />
      </PressScale>
    </View>
  );
}

const useStyles = themedStyles((p) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: p.bg },
    scrollContent: { paddingBottom: 120 },
    pad: { marginHorizontal: SIZE.pageX },
    nameField: {
      marginTop: 4,
      height: 46,
      borderRadius: 12,
      backgroundColor: p.sf,
      borderWidth: 1,
      borderColor: p.ring,
      paddingHorizontal: 12,
      fontFamily: FONTS.displayBold,
      fontSize: 18,
      color: p.ink
    },
    field: {
      flex: 1,
      height: 44,
      borderRadius: 12,
      backgroundColor: p.sf,
      borderWidth: 1,
      borderColor: p.ring,
      paddingHorizontal: 12,
      fontFamily: FONTS.ui,
      fontSize: 14.5,
      color: p.ink
    },
    fieldFocused: { borderColor: p.ink, borderWidth: 1.5 },
    oval: { width: OVAL_W, height: OVAL_H, alignSelf: "center", marginTop: 14 },
    table: {
      position: "absolute",
      left: 34,
      right: 34,
      top: 26,
      bottom: 26,
      borderRadius: 999,
      backgroundColor: FELT.felt,
      borderWidth: 4,
      borderColor: FELT.edge
    },
    tableLine: { position: "absolute", top: 5, left: 5, right: 5, bottom: 5, borderRadius: 999, borderWidth: 1, borderColor: FELT.line },
    center: { ...StyleSheet.absoluteFillObject, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    seatedLabel: { fontFamily: FONTS.uiSemi, fontSize: 9.5, letterSpacing: 0.76, color: FELT.mute },
    seat: { position: "absolute", left: 0, top: 0 },
    emptySeat: {
      width: SEAT_HALF * 2,
      height: SEAT_HALF * 2,
      borderRadius: SEAT_HALF,
      borderWidth: 2,
      borderColor: p.bg,
      backgroundColor: p.sf,
      alignItems: "center",
      justifyContent: "center"
    },
    addRow: { flexDirection: "row", gap: 8, marginTop: 14 },
    addButton: { width: 44, height: 44, borderRadius: 12, backgroundColor: p.ink, alignItems: "center", justifyContent: "center" },
    pills: { gap: 6, paddingHorizontal: SIZE.pageX },
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 30,
      paddingLeft: 4,
      paddingRight: 11,
      borderRadius: 15,
      backgroundColor: p.sf,
      borderWidth: 1,
      borderColor: p.ring
    },
    pillText: { fontFamily: FONTS.uiMedium, fontSize: 13, color: p.ink },
    helper: { marginHorizontal: 20, fontFamily: FONTS.ui, fontSize: 13, color: p.ink3 },
    row: { height: SIZE.row, flexDirection: "row", alignItems: "center", gap: 11, paddingLeft: 14, paddingRight: 6 },
    rowName: { flex: 1, fontFamily: FONTS.uiSemi, fontSize: 14.5, color: p.ink },
    dock: { position: "absolute", left: SIZE.pageX, right: SIZE.pageX, bottom: 24 },
    dockButton: { width: "100%" }
  })
);
