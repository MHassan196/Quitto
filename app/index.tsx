import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import Animated from "react-native-reanimated";
import { getGamePlayers, listGames, GamePlayerRow, GameSummary } from "@/db/games";
import { firstName } from "@/lib/format";
import { FONTS, SIZE, themedStyles, usePalette } from "@/lib/theme";
import GameCard from "@/components/GameCard";
import PlayingCard, { ACE_OF_SPADES, GREEN_BACK, QUEEN_OF_HEARTS, RED_BACK } from "@/components/PlayingCard";
import { Avatar, Button, Divider, Group, IconButton, Peers, PressScale, SectionLabel, useLift } from "@/components/ui";
import { glide, slideOutCollapse } from "@/components/transitions";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function todayLabel(date: Date): string {
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export default function HomeScreen() {
  const router = useRouter();
  const s = useStyles();
  const lift = useLift();
  const [live, setLive] = useState<GameSummary[]>([]);
  const [completed, setCompleted] = useState<GameSummary[]>([]);
  const [featuredPlayers, setFeaturedPlayers] = useState<GamePlayerRow[]>([]);

  const reload = useCallback(() => {
    const games = listGames();
    setLive(games.live);
    setCompleted(games.completed);
    setFeaturedPlayers(games.live[0] ? getGamePlayers(games.live[0].id) : []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const isEmpty = live.length === 0 && completed.length === 0;
  const [featured, ...otherLive] = live;
  const open = (game: GameSummary) => router.push(`/game/${game.id}`);

  return (
    <SafeAreaView style={s.safeArea} edges={["top"]}>
      <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={s.header}>
          <View>
            <Text style={s.date}>{todayLabel(new Date())}</Text>
            <Text style={s.title} accessibilityRole="header">
              Quitto
            </Text>
          </View>
          {isEmpty ? null : <IconButton icon="bar-chart-2" label="Summary of all games" onPress={() => router.push("/summary")} />}
        </View>

        {isEmpty ? <EmptyHand /> : null}

        {featured ? <GameCard game={featured} players={featuredPlayers} onPress={() => open(featured)} /> : null}

        {otherLive.length > 0 ? (
          <>
            <SectionLabel left="Live" right={otherLive.length} />
            <Group>
              {otherLive.map((game, index) => (
                <GameRow key={game.id} game={game} first={index === 0} onPress={() => open(game)} />
              ))}
            </Group>
          </>
        ) : null}

        {completed.length > 0 ? (
          <>
            <SectionLabel left="Completed" right={completed.length} />
            <Group>
              {completed.map((game, index) => (
                <GameRow key={game.id} game={game} first={index === 0} onPress={() => open(game)} />
              ))}
            </Group>
          </>
        ) : null}
      </ScrollView>

      <View style={s.fab}>
        <Button label="New game" icon="plus" onPress={() => router.push("/new-game")} style={lift} />
      </View>
    </SafeAreaView>
  );
}

function GameRow({ game, first, onPress }: { game: GameSummary; first: boolean; onPress: () => void }) {
  const s = useStyles();
  const palette = usePalette();
  const isLive = game.status === "active";
  const winnerSeat = game.winner_name ? game.player_names.indexOf(game.winner_name) : -1;
  const subtitle = isLive
    ? `Round ${game.round_count} · ${game.leader_name && game.round_count > 0 ? `${firstName(game.leader_name)} leads` : "Just started"}`
    : `${game.winner_name ? `${firstName(game.winner_name)} won` : "No winner"} · ${game.round_count} round${game.round_count === 1 ? "" : "s"}`;

  return (
    <Animated.View exiting={slideOutCollapse} layout={glide}>
      <Peers names={game.player_names}>
        <PressScale onPress={onPress} scale={0.98} silent style={s.row} accessibilityRole="button" accessibilityLabel={game.name}>
          {first ? null : <Divider />}
          {isLive ? (
            <View style={s.stack}>
              {game.player_names.slice(0, 3).map((name, seat) => (
                <Avatar key={`${name}-${seat}`} name={name} seat={seat} size="xs" ringColor={palette.sf} style={seat > 0 ? s.stacked : undefined} />
              ))}
            </View>
          ) : (
            <View style={s.ace}>
              <PlayingCard card={ACE_OF_SPADES} width={22} />
            </View>
          )}
          <View style={s.rowText}>
            <Text style={s.rowTitle} numberOfLines={1}>
              {game.name}
            </Text>
            <Text style={s.rowSub} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          {isLive || !game.winner_name ? (
            <Feather name="chevron-right" size={15} color={palette.ink3} />
          ) : (
            <Avatar name={game.winner_name} seat={winnerSeat} size="xs" />
          )}
        </PressScale>
      </Peers>
    </Animated.View>
  );
}

/** Empty Home: a small fanned hand and one line of help. */
function EmptyHand() {
  const s = useStyles();
  const fan = [
    { card: GREEN_BACK, x: -40, y: 10, r: -16 },
    { card: RED_BACK, x: 0, y: 0, r: -2 },
    { card: QUEEN_OF_HEARTS, x: 40, y: 8, r: 13 }
  ];
  return (
    <View style={s.empty}>
      <View style={s.hand}>
        {fan.map(({ card, x, y, r }, i) => (
          <PlayingCard key={i} card={card} width={64} style={[s.handCard, { transform: [{ translateX: x }, { translateY: y }, { rotate: `${r}deg` }] }]} />
        ))}
      </View>
      <Text style={s.emptyTitle}>No games yet</Text>
      <Text style={s.emptyBody}>You haven't started a game yet. Tap New game to add players and begin.</Text>
    </View>
  );
}

const useStyles = themedStyles((p) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: p.bg },
    scrollContent: { paddingBottom: 120 },
    header: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingRight: 10 },
    date: { paddingTop: 8, paddingHorizontal: 20, fontFamily: FONTS.ui, fontSize: 12.5, color: p.ink3 },
    title: { paddingTop: 2, paddingHorizontal: 20, fontFamily: FONTS.display, fontSize: 28, letterSpacing: -0.98, color: p.ink },
    fab: { position: "absolute", right: SIZE.pageX, bottom: 24 },
    row: { height: SIZE.row, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 14 },
    rowText: { flex: 1, minWidth: 0 },
    rowTitle: { fontFamily: FONTS.uiSemi, fontSize: 14.5, color: p.ink },
    rowSub: { fontFamily: FONTS.ui, fontSize: 11.5, color: p.ink3, marginTop: 1 },
    stack: { flexDirection: "row", width: 52 },
    stacked: { marginLeft: -8 },
    ace: { width: 30, alignItems: "center" },
    empty: { alignItems: "center", marginTop: 72, paddingHorizontal: 32 },
    hand: { width: 170, height: 120 },
    handCard: { position: "absolute", left: 53, top: 4 },
    emptyTitle: { marginTop: 18, fontFamily: FONTS.displayBold, fontSize: 20, letterSpacing: -0.4, color: p.ink },
    emptyBody: { marginTop: 6, fontFamily: FONTS.ui, fontSize: 13.5, lineHeight: 20, textAlign: "center", color: p.ink3 }
  })
);
