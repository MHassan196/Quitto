import React, { useCallback, useRef, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming
} from "react-native-reanimated";
import { commitRound, deleteGame, getGame, getGamePlayers, getRoundCount, renameGame, undoLastRound, Game, GamePlayerRow } from "@/db/games";
import { getRoundHistory } from "@/db/rounds";
import { firstName, isFailedQuit, lastRoundLabel, playerStatusCaption, LastRound } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { EASE, wait } from "@/lib/motion";
import { ApplyRoundResult, ActivePlayer, ELIMINATION_THRESHOLD, FAILED_QUIT_PENALTY, RoundEntryInput } from "@/lib/scoring";
import { ACCENT, FELT, FONTS, SIZE, themedStyles, usePalette } from "@/lib/theme";
import AddRoundSheet from "@/components/AddRoundSheet";
import { Deck, FeltPanel, Lanes, Muck } from "@/components/Felt";
import { FlyingCard, Frame } from "@/components/keyframes";
import Odometer from "@/components/Odometer";
import { ActionSheet, IslandAlert, IslandMessage, Toast } from "@/components/Overlays";
import PenaltyTakeover, { PenaltyInfo, Rect } from "@/components/PenaltyTakeover";
import PlayerBoardRow, { RowEffect } from "@/components/PlayerBoardRow";
import { GREEN_BACK } from "@/components/PlayingCard";
import { dimCollapse, glide, riseIn } from "@/components/transitions";
import { Avatar, Button, IconButton, NavBar, PressScale, SectionLabel, useLift, Peers } from "@/components/ui";
import WinnerTakeover from "@/components/WinnerTakeover";

interface Flight {
  key: number;
  frames: Frame[];
  width: number;
  duration: number;
  delay: number;
  easing: (typeof EASE)[keyof typeof EASE];
}

interface Penalty {
  key: number;
  info: PenaltyInfo;
  onLand: () => void;
  onDone: () => void;
}

const MUCK_ANGLES = [-24, 12, -8, 20, -16, 6];

function measure(view: View | null): Promise<Rect | null> {
  return new Promise((resolve) => {
    if (!view) {
      resolve(null);
      return;
    }
    view.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });
}

export default function GameBoardScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useStyles();
  const palette = usePalette();
  const lift = useLift();
  const reduceMotion = useReducedMotion();

  const [game, setGame] = useState<Game | null>(null);
  const [players, setPlayers] = useState<GamePlayerRow[]>([]);
  const [roundCount, setRoundCount] = useState(0);
  const [lastRound, setLastRound] = useState<Record<string, LastRound>>({});
  const [sheetVisible, setSheetVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  // Display-only state for the round animations; the database is already final.
  const [held, setHeld] = useState<Record<string, number>>({});
  const [dying, setDying] = useState<string[]>([]);
  const [effects, setEffects] = useState<Record<string, RowEffect>>({});
  const [pulseKey, setPulseKey] = useState(0);
  const [alert, setAlert] = useState<IslandMessage | null>(null);
  const [penalty, setPenalty] = useState<Penalty | null>(null);
  const [winner, setWinner] = useState<{ name: string; seat: number; rounds: number } | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState("");

  const recede = useSharedValue(0);
  const spin = useSharedValue(0);
  const underline = useSharedValue(0);
  const titlePop = useSharedValue(1);
  const nextKey = useRef(0);
  const rootRef = useRef<View>(null);
  const deckRef = useRef<View>(null);
  const muckRef = useRef<View>(null);
  const rowRefs = useRef<Record<string, View | null>>({});

  const key = () => ++nextKey.current;

  const reload = useCallback(() => {
    if (!id) return;
    setGame(getGame(id));
    setPlayers(getGamePlayers(id));
    setRoundCount(getRoundCount(id));
    const history = getRoundHistory(id);
    const latest = history[history.length - 1];
    const byPlayer: Record<string, LastRound> = {};
    for (const entry of latest?.entries ?? []) {
      byPlayer[entry.game_player_id] = {
        delta: entry.delta,
        calledQuit: entry.called_quit === 1,
        snappedBack: entry.snapped_back === 1
      };
    }
    setLastRound(byPlayer);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const boardStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.08 * recede.value }] }));
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  const underlineStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: underline.value }] }));
  const titleStyle = useAnimatedStyle(() => ({ transform: [{ scale: titlePop.value }] }));

  if (!game) {
    return <View style={s.safeArea} />;
  }

  const active = players.filter((p) => !p.is_eliminated);
  const inRows = players.filter((p) => !p.is_eliminated || dying.includes(p.id));
  const outRows = players.filter((p) => p.is_eliminated && !dying.includes(p.id));
  const displayScore = (p: GamePlayerRow) => held[p.id] ?? p.final_score ?? p.running_total;
  const leaderId = active.length > 0 ? active.reduce((min, p) => (displayScore(p) < displayScore(min) ? p : min)).id : null;
  const seats = Object.fromEntries(players.map((p) => [p.id, p.sort_order]));

  const sheetPlayers: ActivePlayer[] = active.map((p) => ({
    id: p.id,
    playerId: p.player_id,
    name: p.player_name,
    runningTotal: p.running_total
  }));

  async function rootOffset() {
    return (await measure(rootRef.current)) ?? { x: 0, y: 0, width: 0, height: 0 };
  }

  function toLocal(rect: Rect, root: Rect): Rect {
    return { ...rect, x: rect.x - root.x, y: rect.y - root.y };
  }

  function showAlert(message: Omit<IslandMessage, "id">) {
    setAlert({ ...message, id: key() });
  }

  function flash(ids: string[], kind: RowEffect["kind"]) {
    setEffects((previous) => {
      const next = { ...previous };
      for (const playerId of ids) next[playerId] = { id: key(), kind };
      return next;
    });
  }

  function finishGame(result: ApplyRoundResult, before: GamePlayerRow[], roundNumber: number) {
    const champion = before.find((p) => p.id === result.winnerId);
    if (!champion || reduceMotion) {
      router.replace(`/game/${id}/game-over`);
      return;
    }
    setWinner({ name: champion.player_name, seat: champion.sort_order, rounds: roundNumber });
  }

  /** Plays the round's rule moments in order: failed quit, exactly 100, eliminations, winner. */
  async function playRound(before: GamePlayerRow[], entries: RoundEntryInput[], result: ApplyRoundResult, roundNumber: number) {
    const byId = new Map(before.map((p) => [p.id, p]));
    const failed = result.results.find((r) => isFailedQuit(r));
    const snaps = result.results.filter((r) => r.snappedBack);
    const outs = result.results.filter((r) => r.eliminatedThisRound);

    if (reduceMotion || (!failed && snaps.length === 0 && outs.length === 0)) {
      reload();
      if (result.gameOver) finishGame(result, before, roundNumber);
      return;
    }

    setBusy(true);
    const applyResult = () => {
      setHeld(Object.fromEntries(snaps.map((r) => [r.gamePlayerId, ELIMINATION_THRESHOLD])));
      setDying(outs.map((r) => r.gamePlayerId));
      reload();
    };

    if (failed) {
      const quitter = byId.get(failed.gamePlayerId);
      const quitHand = entries.find((e) => e.gamePlayerId === failed.gamePlayerId)?.handPoints ?? 0;
      const min = Math.min(...entries.map((e) => e.handPoints));
      const lowest = entries.filter((e) => e.handPoints === min).map((e) => firstName(byId.get(e.gamePlayerId)?.player_name ?? ""));
      const [root, deck, row] = await Promise.all([rootOffset(), measure(deckRef.current), measure(rowRefs.current[failed.gamePlayerId] ?? null)]);
      await wait(250);
      if (quitter && deck && row) {
        const rowLocal = toLocal(row, root);
        await new Promise<void>((resolve) => {
          setPenalty({
            key: key(),
            info: {
              name: quitter.player_name,
              seat: quitter.sort_order,
              from: quitter.running_total,
              to: quitter.running_total + FAILED_QUIT_PENALTY,
              why: `${lowest.join(" & ")} had the lower hand · ${min} vs ${quitHand}`,
              deck: toLocal(deck, root),
              target: { x: rowLocal.x + rowLocal.width - 60, y: rowLocal.y, width: 46, height: rowLocal.height }
            },
            onLand: () => {
              applyResult();
              flash([failed.gamePlayerId], "hit");
            },
            onDone: () => {
              setPenalty(null);
              resolve();
            }
          });
        });
      } else {
        applyResult();
      }
    } else {
      applyResult();
    }

    if (snaps.length > 0) {
      await wait(800);
      flash(snaps.map((r) => r.gamePlayerId), "snap");
      setPulseKey((k) => k + 1);
      const names = snaps.map((r) => firstName(byId.get(r.gamePlayerId)?.player_name ?? ""));
      showAlert({ color: ACCENT.amber, icon: "rotate-ccw", title: `${names.join(" & ")} hit exactly 100`, subtitle: "Bounced back to 70 · still in" });
      haptic.success();
      await wait(700);
      setHeld({});
      await wait(1000);
    }

    if (outs.length > 0) {
      await wait(750);
      const names = outs.map((r) => firstName(byId.get(r.gamePlayerId)?.player_name ?? ""));
      const scores = outs.map((r) => r.runningTotalAfter).join(" & ");
      showAlert({
        color: ACCENT.red,
        icon: "minus-circle",
        title: `${names.join(" & ")} ${outs.length === 1 ? "folds" : "fold"} · out`,
        subtitle: `Final score ${scores} · round ${roundNumber}`
      });
      haptic.error();
      flash(outs.map((r) => r.gamePlayerId), "out");
      await wait(300);
      await tossToMuck(outs.map((r) => r.gamePlayerId), before.filter((p) => p.is_eliminated).length);
      await wait(result.gameOver ? 400 : 1000);
      setDying([]);
      setFlights([]);
    }

    setBusy(false);
    if (result.gameOver) finishGame(result, before, roundNumber);
  }

  /** Two face-down cards per eliminated player, tossed from their row onto the muck. */
  async function tossToMuck(ids: string[], alreadyOut: number) {
    const [root, muck] = await Promise.all([rootOffset(), measure(muckRef.current)]);
    if (!muck) return;
    const muckLocal = toLocal(muck, root);
    const next: Flight[] = [];
    for (const [n, playerId] of ids.entries()) {
      const row = await measure(rowRefs.current[playerId] ?? null);
      if (!row) continue;
      const av = { x: row.x - root.x + 14, y: row.y - root.y + 11 };
      for (const i of [0, 1]) {
        const slot = (alreadyOut + n) * 2 + i;
        const rot = MUCK_ANGLES[slot % MUCK_ANGLES.length];
        next.push({
          key: key(),
          width: 30,
          duration: 720,
          delay: i * 110 + n * 160,
          easing: EASE.toss,
          frames: [
            { at: 0, x: av.x, y: av.y - 6, scale: 0.7, opacity: 0 },
            { at: 0.2, x: av.x + 10, y: av.y - 20, rotate: rot / 3 },
            { at: 1, x: muckLocal.x + (slot % 2) * 6, y: muckLocal.y + (slot % 2) * 4, rotate: rot }
          ]
        });
      }
    }
    setFlights(next);
  }

  function handleSaveRound(entries: { gamePlayerId: string; handPoints: number; calledQuit: boolean }[]) {
    if (!id) return;
    const before = players;
    const roundNumber = roundCount + 1;
    const result = commitRound(id, entries);
    setSheetVisible(false);
    playRound(before, entries, result, roundNumber);
  }

  function handleUndo() {
    if (!id) return;
    Alert.alert("Undo last round?", "This reverses the most recent round's scores.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Undo",
        style: "destructive",
        onPress: async () => {
          const undone = roundCount;
          undoLastRound(id);
          if (!reduceMotion) {
            setBusy(true);
            spin.value = withSequence(withTiming(-360, { duration: 600, easing: EASE.out }), withTiming(0, { duration: 0 }));
            const [root, deck, row] = await Promise.all([rootOffset(), measure(deckRef.current), measure(rowRefs.current[active[0]?.id] ?? null)]);
            if (deck && row) {
              const from = { x: row.x - root.x + 14, y: row.y - root.y + 11 };
              const to = toLocal(deck, root);
              setFlights([
                {
                  key: key(),
                  width: 36,
                  duration: 650,
                  delay: 0,
                  easing: EASE.undo,
                  frames: [
                    { at: 0, x: from.x + 60, y: from.y, rotate: 10, scale: 0.9, opacity: 0 },
                    { at: 0.3, x: from.x + 90, y: from.y - 30, rotate: -6 },
                    { at: 1, x: to.x, y: to.y - 16 }
                  ]
                }
              ]);
              await wait(650);
            }
            setFlights([]);
            setBusy(false);
          }
          setHeld({});
          setDying([]);
          reload();
          setToast({ id: key(), text: `Round ${undone} undone` });
        }
      }
    ]);
  }

  function confirmDelete() {
    if (!id) return;
    Alert.alert("Delete this game?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteGame(id);
          haptic.warning();
          // navigate (not replace) returns to the Home already in the stack, so its row can collapse.
          router.navigate("/");
        }
      }
    ]);
  }

  function startRename() {
    setRenameValue(game?.name ?? "");
    setRenaming(true);
    underline.value = withTiming(1, { duration: 400, easing: EASE.out });
  }

  function commitRename() {
    if (!id || !renaming) return;
    renameGame(id, renameValue);
    haptic.light();
    setRenaming(false);
    underline.value = withTiming(0, { duration: 250, easing: EASE.out });
    titlePop.value = withSequence(withTiming(1.06, { duration: 0 }), withTiming(1, { duration: 400, easing: EASE.spring }));
    reload();
  }

  const title = renaming ? (
    <View style={s.renameWrap}>
      <TextInput
        value={renameValue}
        onChangeText={setRenameValue}
        onSubmitEditing={commitRename}
        onBlur={commitRename}
        autoFocus
        selectTextOnFocus
        returnKeyType="done"
        selectionColor={palette.sel}
        style={s.renameInput}
        accessibilityLabel="Game name"
      />
      <Animated.View style={[s.underline, underlineStyle]} />
    </View>
  ) : (
    <PressScale onPress={startRename} scale={0.98} silent accessibilityRole="button" accessibilityLabel={`${game.name}. Tap to rename`}>
      <Animated.Text style={[s.titleText, titleStyle]} numberOfLines={1}>
        {game.name}
      </Animated.Text>
    </PressScale>
  );

  const muckCount = 2 * players.filter((p) => p.is_eliminated && !dying.includes(p.id)).length;

  return (
    <Peers names={players.map((p) => p.player_name)}>
      <SafeAreaView style={s.safeArea}>
        <View ref={rootRef} collapsable={false} style={s.root}>
          <Animated.View style={[s.board, boardStyle]}>
            <NavBar
              left={<IconButton icon="chevron-left" label="Home" onPress={() => router.push("/")} />}
              title={title}
              subtitle={renaming ? undefined : game.status === "active" ? "Live" : "Completed"}
              right={
                renaming ? (
                  <IconButton icon="check" label="Save name" onPress={commitRename} />
                ) : (
                  <>
                    <IconButton icon="clock" label="History" onPress={() => router.push(`/game/${id}/history`)} />
                    <IconButton icon="more-horizontal" label="More" onPress={() => setMenuOpen(true)} />
                  </>
                )
              }
            />

            <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
              <FeltPanel style={s.felt}>
                <View style={s.feltTop}>
                  <View style={s.feltLeft}>
                    <Text style={s.kicker}>ROUND</Text>
                    <View style={s.bigRow}>
                      <Odometer value={roundCount} fontSize={34} fontFamily={FONTS.display} color={FELT.text} letterSpacing={-1.36} />
                      <View style={s.stillIn}>
                        <Odometer value={active.length + dying.length} fontSize={11.5} fontFamily={FONTS.uiSemi} color={FELT.text} />
                        <Text style={s.stillInText}> of {players.length} still in</Text>
                      </View>
                    </View>
                  </View>
                  <Muck ref={muckRef} count={muckCount} />
                  <Deck ref={deckRef} />
                </View>
                <Lanes
                  raceIn
                  pulseKey={pulseKey}
                  lanes={players.map((p) => ({
                    id: p.id,
                    name: p.player_name,
                    seat: p.sort_order,
                    value: displayScore(p),
                    out: p.is_eliminated === 1
                  }))}
                />
              </FeltPanel>

              <SectionLabel left="Players" right="Last round" />
              <View style={s.group}>
                {inRows.map((p, index) => {
                  const last = lastRound[p.id] ?? null;
                  const score = displayScore(p);
                  const isDying = dying.includes(p.id);
                  const caption = playerStatusCaption({
                    isLowest: p.id === leaderId,
                    runningTotal: p.running_total,
                    roundsPlayed: roundCount,
                    last
                  });
                  return (
                    <Animated.View key={p.id} entering={riseIn(150 + index * 50)} exiting={dimCollapse} layout={glide}>
                      <PlayerBoardRow
                        ref={(view) => {
                          rowRefs.current[p.id] = view;
                        }}
                        name={p.player_name}
                        seat={p.sort_order}
                        score={score}
                        last={lastRoundLabel(last)}
                        lastTone={
                          isDying || (last && isFailedQuit(last)) ? "danger" : last?.snappedBack ? "snap" : last?.delta === 0 ? "zero" : "plain"
                        }
                        scoreTone={score > ELIMINATION_THRESHOLD ? "danger" : held[p.id] !== undefined ? "snap" : "plain"}
                        isLeader={p.id === leaderId}
                        caption={isDying ? `Out · final ${score}` : caption.text}
                        captionTone={isDying ? "danger" : caption.tone}
                        first={index === 0}
                        dimmed={isDying}
                        effect={effects[p.id] ?? null}
                      />
                    </Animated.View>
                  );
                })}
              </View>

              {outRows.map((p) => (
                <Animated.View key={p.id} entering={FadeInDown.duration(500)} style={s.outRow}>
                  <Avatar name={p.player_name} seat={p.sort_order} size="xs" />
                  <Text style={s.outName} numberOfLines={1}>
                    {p.player_name} · out in round {p.eliminated_at_round}
                  </Text>
                  <Text style={s.outScore}>{p.final_score ?? p.running_total}</Text>
                </Animated.View>
              ))}
            </ScrollView>

            <View style={s.dock}>
              <PressScale
                onPress={() => !busy && handleUndo()}
                disabled={roundCount === 0}
                style={[s.undo, lift, roundCount === 0 && s.undoOff]}
                accessibilityRole="button"
                accessibilityLabel="Undo last round"
                accessibilityState={{ disabled: roundCount === 0 }}
              >
                <Animated.View style={spinStyle}>
                  <Feather name="rotate-ccw" size={18} color={palette.ink} />
                </Animated.View>
              </PressScale>
              <Button
                label={`Add round ${roundCount + 1}`}
                icon="plus"
                onPress={() => !busy && setSheetVisible(true)}
                style={[s.addRound, lift]}
              />
            </View>
          </Animated.View>

          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {flights.map((f) => (
              <FlyingCard key={f.key} card={GREEN_BACK} frames={f.frames} width={f.width} duration={f.duration} delay={f.delay} easing={f.easing} />
            ))}
          </View>
          <Toast message={toast} onHidden={() => setToast(null)} />
          {penalty ? <PenaltyTakeover key={penalty.key} info={penalty.info} recede={recede} onLand={penalty.onLand} onDone={penalty.onDone} /> : null}
        </View>

        <IslandAlert message={alert} />
        {winner ? (
          <WinnerTakeover name={winner.name} seat={winner.seat} rounds={winner.rounds} onContinue={() => router.replace(`/game/${id}/game-over`)} />
        ) : null}

        <AddRoundSheet
          visible={sheetVisible}
          onClose={() => setSheetVisible(false)}
          roundNumber={roundCount + 1}
          activePlayers={sheetPlayers}
          seats={seats}
          onSave={handleSaveRound}
        />
        <ActionSheet
          visible={menuOpen}
          onClose={() => setMenuOpen(false)}
          actions={[
            { label: "Rename game", onPress: startRename },
            { label: "Delete game", destructive: true, onPress: confirmDelete }
          ]}
        />
      </SafeAreaView>
    </Peers>
  );
}

const useStyles = themedStyles((p) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: p.bg },
    root: { flex: 1 },
    board: { flex: 1, transformOrigin: "50% 38%" },
    scrollContent: { paddingBottom: 110 },
    titleText: { fontFamily: FONTS.uiSemi, fontSize: 15, color: p.ink, textAlign: "center" },
    renameWrap: { alignSelf: "center", minWidth: 120, maxWidth: "100%" },
    renameInput: { fontFamily: FONTS.uiSemi, fontSize: 15, color: p.ink, textAlign: "center", paddingVertical: 2 },
    underline: { height: 2, backgroundColor: p.ink, marginTop: 1 },
    felt: { marginTop: 4 },
    feltTop: { flexDirection: "row", alignItems: "flex-start", minHeight: 56 },
    feltLeft: { flex: 1 },
    kicker: { fontFamily: FONTS.uiSemi, fontSize: 10, letterSpacing: 1.4, color: FELT.mute },
    bigRow: { flexDirection: "row", alignItems: "flex-end", gap: 9, marginTop: 3 },
    stillIn: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
    stillInText: { fontFamily: FONTS.uiMedium, fontSize: 11.5, color: FELT.mute },
    group: {
      marginHorizontal: SIZE.pageX,
      backgroundColor: p.sf,
      borderRadius: SIZE.groupRadius,
      borderWidth: 1,
      borderColor: p.ring,
      overflow: "hidden"
    },
    outRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8, marginHorizontal: SIZE.pageX, paddingHorizontal: 4 },
    outName: { flex: 1, fontFamily: FONTS.ui, fontSize: 12.5, color: p.ink2, textDecorationLine: "line-through" },
    outScore: { fontFamily: FONTS.displayBold, fontSize: 13, color: ACCENT.red },
    dock: { position: "absolute", left: SIZE.pageX, right: SIZE.pageX, bottom: 24, flexDirection: "row", gap: 8 },
    undo: {
      width: SIZE.button,
      height: SIZE.button,
      borderRadius: SIZE.buttonRadius,
      backgroundColor: p.sf,
      borderWidth: 1,
      borderColor: p.ring,
      alignItems: "center",
      justifyContent: "center"
    },
    undoOff: { opacity: 0.5 },
    addRound: { flex: 1 }
  })
);
