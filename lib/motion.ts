import { Easing } from "react-native-reanimated";

/** The mockup's shared curves. `spring` overshoots like a soft spring but
 * keeps the exact durations from the spec, which a physics spring can't. */
export const EASE = {
  spring: Easing.bezier(0.34, 1.36, 0.5, 1),
  out: Easing.bezier(0.22, 1, 0.36, 1),
  inOut: Easing.bezier(0.7, 0, 0.2, 1),
  sheet: Easing.bezier(0.32, 0.72, 0, 1),
  deal: Easing.bezier(0.25, 0.8, 0.25, 1),
  toss: Easing.bezier(0.2, 0.8, 0.25, 1),
  fly: Easing.bezier(0.6, 0, 0.3, 1),
  flip: Easing.bezier(0.65, 0, 0.35, 1),
  undo: Easing.bezier(0.3, 0.7, 0.25, 1),
  arc: Easing.bezier(0.34, 1.2, 0.5, 1),
  cascade: Easing.bezier(0.3, 0.1, 0.6, 1)
} as const;

/** The same curves as plain functions, for layout-animation builders. */
export const EASE_FN = {
  spring: Easing.bezierFn(0.34, 1.36, 0.5, 1),
  out: Easing.bezierFn(0.22, 1, 0.36, 1),
  sheet: Easing.bezierFn(0.32, 0.72, 0, 1)
} as const;

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
