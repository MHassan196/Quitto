import {
  EntryAnimationsValues,
  ExitAnimationsValues,
  LinearTransition,
  withDelay,
  withTiming
} from "react-native-reanimated";
import { EASE, EASE_FN } from "@/lib/motion";
import { SIZE } from "@/lib/theme";

// Custom layout animations shared by the grouped lists. Every one uses
// withTiming, whose default `ReduceMotion.System` jumps to the end state
// when Reduce Motion is on.

/** Rows below a change glide into place instead of jumping. */
export const glide = LinearTransition.duration(450).easing(EASE_FN.out);

/** A row that slides right and fades (250ms), then closes its gap (450ms). */
export function slideOutCollapse(values: ExitAnimationsValues) {
  "worklet";
  return {
    initialValues: { opacity: 1, height: values.currentHeight, transform: [{ translateX: 0 }] },
    animations: {
      opacity: withTiming(0, { duration: 250, easing: EASE.out }),
      transform: [{ translateX: withTiming(28, { duration: 250, easing: EASE.out }) }],
      height: withDelay(220, withTiming(0, { duration: 450, easing: EASE.out }))
    }
  };
}

/** An eliminated player's row: already dimmed, it collapses on the in-out curve. */
export function dimCollapse(values: ExitAnimationsValues) {
  "worklet";
  return {
    initialValues: { opacity: 0.35, height: values.currentHeight },
    animations: {
      opacity: withTiming(0, { duration: 450 }),
      height: withTiming(0, { duration: 500, easing: EASE.inOut })
    }
  };
}

/** A new row opens up from zero height. */
export function growIn(values: EntryAnimationsValues) {
  "worklet";
  return {
    initialValues: { height: 0, opacity: 0 },
    animations: {
      height: withTiming(values.targetHeight || SIZE.row, { duration: 450, easing: EASE.spring }),
      opacity: withTiming(1, { duration: 350, easing: EASE.out })
    }
  };
}

/** Rows that rise 10pt into place, staggered by `delay`. */
export function riseIn(delay: number, distance = 10) {
  return () => {
    "worklet";
    return {
      initialValues: { opacity: 0, transform: [{ translateY: distance }] },
      animations: {
        opacity: withDelay(delay, withTiming(1, { duration: 450, easing: EASE.out })),
        transform: [{ translateY: withDelay(delay, withTiming(0, { duration: 450, easing: EASE.out })) }]
      }
    };
  };
}
