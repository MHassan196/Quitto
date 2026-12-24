import { useMemo } from "react";
import { useColorScheme } from "react-native";

/** Surface and ink tokens that change between light and dark mode
 * (the `.light` / `.dark` blocks of the v5 mockup). */
export interface Palette {
  scheme: "light" | "dark";
  bg: string;
  sf: string;
  sf2: string;
  ink: string;
  ink2: string;
  ink3: string;
  hair: string;
  ring: string;
  sel: string;
  /** Amber used for text on a light surface (amber itself is too pale on white). */
  amberText: string;
  scrim: string;
}

const LIGHT: Palette = {
  scheme: "light",
  bg: "#F5F5F2",
  sf: "#FFFFFF",
  sf2: "#EFEEEA",
  ink: "#111312",
  ink2: "#5F635F",
  ink3: "#9EA19C",
  hair: "rgba(17,19,18,0.08)",
  ring: "rgba(17,19,18,0.06)",
  sel: "rgba(62,123,250,0.22)",
  amberText: "#B97900",
  scrim: "rgba(10,12,11,0.32)"
};

const DARK: Palette = {
  scheme: "dark",
  bg: "#0B0C0C",
  sf: "#151716",
  sf2: "#1D201F",
  ink: "#F0F1EF",
  ink2: "#A3A8A4",
  ink3: "#686E6A",
  hair: "rgba(255,255,255,0.07)",
  ring: "rgba(255,255,255,0.05)",
  sel: "rgba(62,123,250,0.35)",
  amberText: "#F2A516",
  scrim: "rgba(0,0,0,0.5)"
};

/** Tokens that are the same in both modes. */
export const FELT = {
  felt: "#0E3B2D",
  edge: "#0A2E23",
  takeover: "#0B2A20",
  line: "rgba(255,255,255,0.10)",
  text: "#E9F1EC",
  mute: "rgba(233,241,236,0.55)"
} as const;

export const ACCENT = {
  red: "#E5484D",
  redSoft: "#FF8F8A",
  amber: "#F2A516",
  green: "#12A26B"
} as const;

/** One color per seat, assigned by `sort_order` for the whole game. */
export const SEAT_COLORS = ["#3E7BFA", "#FF6B4A", "#12A26B", "#9B6BFF", "#E8A317", "#E64980"] as const;

export function seatColor(seat: number): string {
  return SEAT_COLORS[((seat % SEAT_COLORS.length) + SEAT_COLORS.length) % SEAT_COLORS.length];
}

export const FONTS = {
  display: "BricolageGrotesque_800ExtraBold",
  displayBold: "BricolageGrotesque_700Bold",
  displaySemi: "BricolageGrotesque_600SemiBold",
  ui: "Inter_400Regular",
  uiMedium: "Inter_500Medium",
  uiSemi: "Inter_600SemiBold",
  uiBold: "Inter_700Bold",
  cardIndex: "PlayfairDisplay_800ExtraBold",
  cardCenter: "PlayfairDisplay_900Black"
} as const;

/** Compact component sizes from the mockup, in points. */
export const SIZE = {
  pageX: 16,
  row: 52,
  dividerInset: 55,
  avatar: 30,
  avatarXs: 22,
  avatarLg: 38,
  button: 46,
  buttonRadius: 14,
  nav: 44,
  iconButton: 34,
  groupRadius: 16,
  feltRadius: 18
} as const;

export function usePalette(): Palette {
  return useColorScheme() === "dark" ? DARK : LIGHT;
}

/** Builds a hook that returns styles for the current color scheme,
 * recomputed only when the scheme changes. */
export function themedStyles<T>(build: (p: Palette) => T): () => T {
  const cache = new Map<Palette, T>();
  return function useThemedStyles() {
    const palette = usePalette();
    return useMemo(() => {
      const hit = cache.get(palette);
      if (hit) return hit;
      const styles = build(palette);
      cache.set(palette, styles);
      return styles;
    }, [palette]);
  };
}
