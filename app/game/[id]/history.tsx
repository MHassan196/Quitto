import React, { useCallback, useEffect, useState } from "react";
import { LayoutChangeEvent, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { getGame, getGamePlayers, Game, GamePlayerRow } from "@/db/games";
import { describeHistoricalRound, getRoundHistory, RoundRow } from "@/db/rounds";
import { firstName, isFailedQuit } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { EASE } from "@/lib/motion";
import { SNAP_BACK_VALUE } from "@/lib/scoring";
import { ACCENT, FONTS, SIZE, themedStyles, usePalette } from "@/lib/theme";
import LedgerTable from "@/components/LedgerTable";
import { Avatar, Divider, Group, IconButton, NavBar, Peers } from "@/components/ui";

type Tab = "ledger" | "rounds";

export default function RoundHistoryScreen() {
  const router = useRouter();
  const s = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [game, setGame] = useState<Game | null>(null);
  const [players, setPlayers] = useState<GamePlayerRow[]>([]);
  const [rounds, setRounds] = useState<RoundRow[]>([]);
  const [tab, setTab] = useState<Tab>("ledger");
  const [expandedRoundId, setExpandedRoundId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      setGame(getGame(id));
      setPlayers(getGamePlayers(id));
      setRounds(getRoundHistory(id));
    }, [id])
  );

  const subtitle = game ? `${game.name} · ${rounds.length} round${rounds.length === 1 ? "" : "s"}` : undefined;

  return (
    <Peers names={players.map((p) => p.player_name)}>
      <SafeAreaView style={s.safeArea}>
        <NavBar left={<IconButton icon="chevron-left" label="Back" onPress={() => router.back()} />} title="History" subtitle={subtitle} />

        <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
          <Totals players={players} />

          {rounds.length === 0 ? (
            <Text style={s.empty}>No rounds played yet.</Text>
          ) : (
            <>
              <Segmented value={tab} onChange={setTab} />
              {tab === "ledger" ? (
                <>
                  <Group>
                    <LedgerTable players={players} rounds={rounds} />
                  </Group>
                  <View style={s.legend}>
                    <Text style={s.legendText}>
                      <Text style={s.legendZero}>0</Text> lowest
                    </Text>
                    <View style={s.legendItem}>
                      <Text style={[s.tag, s.tagRed]}>+25</Text>
                      <Text style={s.legendText}>failed quit</Text>
                    </View>
                    <View style={s.legendItem}>
                      <Text style={[s.tag, s.tagAmber]}>→{SNAP_BACK_VALUE}</Text>
                      <Text style={s.legendText}>exactly 100</Text>
                    </View>
                  </View>
                </>
              ) : (
                <Group>
                  {rounds
                    .slice()
                    .reverse()
                    .map((round, index) => (
                      <RoundRecap
                        key={round.id}
                        round={round}
                        players={players}
                        first={index === 0}
                        open={expandedRoundId === round.id}
                        onToggle={() => setExpandedRoundId(expandedRoundId === round.id ? null : round.id)}
                      />
                    ))}
                </Group>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Peers>
  );
}

function Totals({ players }: { players: GamePlayerRow[] }) {
  const s = useStyles();
  if (players.length === 0) return null;
  return (
    <View style={s.totals}>
      {players.map((player, index) => {
        const out = player.is_eliminated === 1;
        return (
          <View key={player.id} style={[s.total, index > 0 && s.totalDivider, out && s.totalOut]}>
            <Avatar name={player.player_name} seat={player.sort_order} size="xs" />
            <Text style={[s.totalValue, out && { color: ACCENT.red }]}>{player.final_score ?? player.running_total}</Text>
            <Text style={s.totalName} numberOfLines={1}>
              {out ? "Out" : firstName(player.player_name)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function Segmented({ value, onChange }: { value: Tab; onChange: (tab: Tab) => void }) {
  const s = useStyles();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const thumb = useSharedValue(value === "ledger" ? 0 : 1);

  useEffect(() => {
    const target = value === "ledger" ? 0 : 1;
    thumb.value = reduceMotion ? target : withTiming(target, { duration: 400, easing: EASE.spring });
  }, [value, reduceMotion, thumb]);

  const half = (width - 4) / 2;
  const thumbStyle = useAnimatedStyle(() => ({ width: half, transform: [{ translateX: thumb.value * half }] }));
  const tabs: { key: Tab; label: string }[] = [
    { key: "ledger", label: "Ledger" },
    { key: "rounds", label: "Rounds" }
  ];

  return (
    <View style={s.seg} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} accessibilityRole="tablist">
      {width > 0 ? <Animated.View style={[s.segThumb, thumbStyle]} /> : null}
      {tabs.map((tab) => (
        <Pressable
          key={tab.key}
          style={s.segItem}
          onPress={() => {
            if (tab.key !== value) haptic.selection();
            onChange(tab.key);
          }}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === tab.key }}
        >
          <Text style={[s.segText, value === tab.key && s.segTextOn]}>{tab.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function RoundRecap({
  round,
  players,
  first,
  open,
  onToggle
}: {
  round: RoundRow;
  players: GamePlayerRow[];
  first: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const s = useStyles();
  const palette = usePalette();
  const reduceMotion = useReducedMotion();
  const [bodyHeight, setBodyHeight] = useState(0);
  const progress = useSharedValue(open ? 1 : 0);

  useEffect(() => {
    progress.value = reduceMotion ? (open ? 1 : 0) : withTiming(open ? 1 : 0, { duration: 450, easing: EASE.out });
  }, [open, reduceMotion, progress]);

  const bodyStyle = useAnimatedStyle(() => ({ height: progress.value * bodyHeight, opacity: progress.value }));
  const chevronStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.value * 180}deg` }] }));

  const failed = round.entries.some((e) => isFailedQuit({ calledQuit: e.called_quit === 1, delta: e.delta }));
  const snapped = round.entries.some((e) => e.snapped_back === 1);
  const outs = players.filter((p) => p.is_eliminated === 1 && p.eliminated_at_round === round.round_number);
  const recap = describeHistoricalRound(round);

  return (
    <View>
      {first ? null : <Divider plain />}
      <Pressable onPress={onToggle} style={s.recapRow} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <View style={s.recapTitle}>
          <Text style={s.recapText}>Round {round.round_number}</Text>
          {failed ? <Text style={[s.tag, s.tagSoftRed]}>Failed quit</Text> : null}
          {outs.map((p) => (
            <Text key={p.id} style={[s.tag, s.tagSoftRed]}>
              {firstName(p.player_name)} out
            </Text>
          ))}
          {snapped ? <Text style={[s.tag, s.tagSoftAmber]}>Exactly 100</Text> : null}
        </View>
        <Animated.View style={chevronStyle}>
          <Feather name="chevron-down" size={15} color={palette.ink3} />
        </Animated.View>
      </Pressable>
      <Animated.View style={[s.recapBody, bodyStyle]}>
        <Text style={s.recapDetail}>{recap}</Text>
      </Animated.View>
      {/* Measures the recap's natural height off-screen so the open animation knows its target. */}
      <View style={s.measure} pointerEvents="none" onLayout={(e) => setBodyHeight(e.nativeEvent.layout.height)}>
        <Text style={s.recapDetail}>{recap}</Text>
      </View>
    </View>
  );
}

const useStyles = themedStyles((p) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: p.bg },
    scrollContent: { paddingBottom: 40 },
    empty: { marginTop: 24, textAlign: "center", fontFamily: FONTS.ui, fontSize: 13.5, color: p.ink3 },
    totals: {
      flexDirection: "row",
      marginTop: 4,
      marginHorizontal: SIZE.pageX,
      backgroundColor: p.sf,
      borderRadius: SIZE.groupRadius,
      borderWidth: 1,
      borderColor: p.ring
    },
    total: { flex: 1, minWidth: 0, paddingVertical: 10, paddingHorizontal: 4, alignItems: "center", gap: 4 },
    totalDivider: { borderLeftWidth: StyleSheet.hairlineWidth * 2, borderLeftColor: p.hair },
    totalOut: { opacity: 0.55 },
    totalValue: { fontFamily: FONTS.displayBold, fontSize: 18, lineHeight: 20, color: p.ink },
    totalName: { fontFamily: FONTS.ui, fontSize: 10.5, color: p.ink3 },
    seg: { flexDirection: "row", backgroundColor: p.sf2, borderRadius: 10, padding: 2, marginHorizontal: SIZE.pageX, marginTop: 12, marginBottom: 10 },
    segThumb: { position: "absolute", left: 2, top: 2, bottom: 2, borderRadius: 8, backgroundColor: p.sf, borderWidth: 1, borderColor: p.ring },
    segItem: { flex: 1, alignItems: "center", paddingVertical: 6 },
    segText: { fontFamily: FONTS.uiSemi, fontSize: 12.5, color: p.ink2 },
    segTextOn: { color: p.ink },
    legend: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12, paddingTop: 10, paddingHorizontal: 20 },
    legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
    legendText: { fontFamily: FONTS.ui, fontSize: 11, color: p.ink3 },
    legendZero: { color: ACCENT.green, fontFamily: FONTS.uiSemi },
    tag: { overflow: "hidden", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, fontFamily: FONTS.uiSemi, fontSize: 10.5 },
    tagRed: { backgroundColor: ACCENT.red, color: "#fff" },
    tagAmber: { backgroundColor: ACCENT.amber, color: "#fff" },
    tagSoftRed: { backgroundColor: "rgba(229,72,77,0.1)", color: ACCENT.red },
    tagSoftAmber: { backgroundColor: "rgba(242,165,22,0.14)", color: p.amberText },
    recapRow: { height: SIZE.row, flexDirection: "row", alignItems: "center", paddingHorizontal: 14 },
    recapTitle: { flex: 1, flexDirection: "row", alignItems: "center", gap: 5, flexWrap: "wrap" },
    recapText: { fontFamily: FONTS.uiSemi, fontSize: 14.5, color: p.ink },
    recapBody: { overflow: "hidden", paddingHorizontal: 14 },
    recapDetail: { fontFamily: FONTS.ui, fontSize: 12, lineHeight: 18, color: p.ink2, paddingBottom: 12 },
    measure: { position: "absolute", left: 14, right: 14, opacity: 0 }
  })
);
