import React, { createContext, useContext } from "react";
import { Pressable, PressableProps, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { Feather } from "@expo/vector-icons";
import { initials } from "@/lib/format";
import { haptic } from "@/lib/haptics";
import { FONTS, SIZE, seatColor, themedStyles, usePalette } from "@/lib/theme";

type FeatherName = React.ComponentProps<typeof Feather>["name"];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Pressable that dips to `scale` for the 120ms press and plays a light haptic. */
export function PressScale({
  scale = 0.96,
  style,
  children,
  onPressIn,
  onPressOut,
  silent,
  ...rest
}: Omit<PressableProps, "style" | "children"> & {
  scale?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  silent?: boolean;
}) {
  const pressed = useSharedValue(1);
  const reduceMotion = useReducedMotion();
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: pressed.value }] }));
  return (
    <AnimatedPressable
      {...rest}
      style={[style, animated]}
      onPressIn={(event) => {
        if (!reduceMotion) pressed.value = withTiming(scale, { duration: 120 });
        if (!silent && !rest.disabled) haptic.light();
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.value = withTiming(1, { duration: 150 });
        onPressOut?.(event);
      }}
    >
      {children}
    </AnimatedPressable>
  );
}

/** The names sitting at the same table, so avatars keep their initials
 * distinct (Hassan "HS" next to Hasnain "HN" instead of two "HA"s). */
const PeersContext = createContext<readonly string[]>([]);

export function Peers({ names, children }: { names: readonly string[]; children: React.ReactNode }) {
  return <PeersContext.Provider value={names}>{children}</PeersContext.Provider>;
}

export function Avatar({
  name,
  seat,
  size = "md",
  ringColor,
  style
}: {
  name: string;
  seat: number;
  size?: "xs" | "md" | "lg";
  ringColor?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const peers = useContext(PeersContext);
  const box = size === "xs" ? SIZE.avatarXs : size === "lg" ? SIZE.avatarLg : SIZE.avatar;
  const fontSize = size === "xs" ? 8.5 : size === "lg" ? 12.5 : 10.5;
  const ring = ringColor ? { borderWidth: size === "lg" ? 3 : 2, borderColor: ringColor } : null;
  const outer = ringColor ? box + (size === "lg" ? 6 : 4) : box;
  return (
    <View
      style={[
        avatarStyles.base,
        { width: outer, height: outer, borderRadius: outer / 2, backgroundColor: seatColor(seat) },
        ring,
        style
      ]}
    >
      <Text style={[avatarStyles.text, { fontSize }]} allowFontScaling={false}>
        {initials(name, peers)}
      </Text>
    </View>
  );
}

const avatarStyles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center" },
  text: { color: "#fff", fontFamily: FONTS.uiSemi }
});

/** A grouped list surface: rows share one rounded card with hairline dividers. */
export function Group({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const s = useStyles();
  return <View style={[s.group, style]}>{children}</View>;
}

/** The hairline between grouped rows, inset past the avatar (or 14pt for plain rows). */
export function Divider({ plain }: { plain?: boolean }) {
  const s = useStyles();
  return <View style={[s.divider, { left: plain ? 14 : SIZE.dividerInset }]} />;
}

export function SectionLabel({ left, right }: { left: string; right?: React.ReactNode }) {
  const s = useStyles();
  return (
    <View style={s.label}>
      <Text style={s.labelText}>{left.toUpperCase()}</Text>
      {typeof right === "string" || typeof right === "number" ? <Text style={s.labelText}>{right}</Text> : right}
    </View>
  );
}

export function Button({
  label,
  icon,
  onPress,
  variant = "primary",
  disabled,
  style
}: {
  label?: string;
  icon?: FeatherName;
  onPress?: () => void;
  variant?: "primary" | "secondary";
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useStyles();
  const palette = usePalette();
  const off = disabled;
  const fg = off ? palette.ink3 : variant === "primary" ? palette.bg : palette.ink;
  return (
    <PressScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[s.button, variant === "secondary" ? s.buttonSecondary : s.buttonPrimary, off && s.buttonOff, style]}
    >
      {icon ? <Feather name={icon} size={label ? 15 : 18} color={fg} /> : null}
      {label ? <Text style={[s.buttonText, { color: fg }]}>{label}</Text> : null}
    </PressScale>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  color
}: {
  icon: FeatherName;
  onPress?: () => void;
  label: string;
  color?: string;
}) {
  const s = useStyles();
  const palette = usePalette();
  return (
    <PressScale onPress={onPress} scale={0.92} style={s.iconButton} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}>
      <Feather name={icon} size={18} color={color ?? palette.ink} />
    </PressScale>
  );
}

/** Keeps the nav title centered when one side has fewer buttons. */
export function NavSpacer() {
  return <View style={{ width: SIZE.iconButton }} />;
}

export function NavBar({
  left,
  title,
  subtitle,
  right
}: {
  left?: React.ReactNode;
  title?: React.ReactNode;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  const s = useStyles();
  return (
    <View style={s.nav}>
      <View style={s.navSide}>{left ?? <NavSpacer />}</View>
      <View style={s.navTitle}>
        {typeof title === "string" ? (
          <Text style={s.navTitleText} numberOfLines={1}>
            {title}
          </Text>
        ) : (
          title
        )}
        {subtitle ? (
          <Text style={s.navSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={[s.navSide, s.navRight]}>{right ?? <NavSpacer />}</View>
    </View>
  );
}

export function Crown({ size = 12 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="#F2A516" />
    </Svg>
  );
}

const useStyles = themedStyles((p) =>
  StyleSheet.create({
    group: {
      marginHorizontal: SIZE.pageX,
      backgroundColor: p.sf,
      borderRadius: SIZE.groupRadius,
      borderWidth: 1,
      borderColor: p.ring,
      overflow: "hidden"
    },
    divider: { position: "absolute", right: 0, top: 0, height: StyleSheet.hairlineWidth * 2, backgroundColor: p.hair },
    label: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingTop: 18,
      paddingBottom: 7,
      paddingHorizontal: 20
    },
    labelText: { fontFamily: FONTS.uiSemi, fontSize: 11, letterSpacing: 0.77, color: p.ink3 },
    button: {
      height: SIZE.button,
      borderRadius: SIZE.buttonRadius,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      paddingHorizontal: 18
    },
    buttonPrimary: { backgroundColor: p.ink },
    buttonSecondary: { backgroundColor: p.sf, borderWidth: 1, borderColor: p.ring },
    buttonOff: { backgroundColor: p.sf2, borderWidth: 0 },
    buttonText: { fontFamily: FONTS.uiSemi, fontSize: 15 },
    iconButton: { width: SIZE.iconButton, height: SIZE.iconButton, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    nav: { height: SIZE.nav, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", gap: 2 },
    navSide: { flexDirection: "row", minWidth: SIZE.iconButton * 2 + 2 },
    navRight: { justifyContent: "flex-end" },
    navTitle: { flex: 1, alignItems: "center", minWidth: 0 },
    navTitleText: { fontFamily: FONTS.uiSemi, fontSize: 15, color: p.ink },
    navSubtitle: { fontFamily: FONTS.uiMedium, fontSize: 11, color: p.ink3 }
  })
);

/** Shared "lift" shadow for docked buttons; RN 0.74 allows one shadow per view. */
export function useLift(): ViewStyle {
  const palette = usePalette();
  return palette.scheme === "dark"
    ? { shadowColor: "#000", shadowOpacity: 0.9, shadowRadius: 15, shadowOffset: { width: 0, height: 16 }, elevation: 8 }
    : { shadowColor: "#111312", shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 6 };
}
