import { MathUtils } from "three";
import { TIMELINE } from "./config.js";

const ease = (start, end, t) => MathUtils.smoothstep(t, start, end);

export const duration = TIMELINE.duration;

export function flight(t) {
  // 0..3s deep winter night + stardust -> 3..7s natural convergence into the fir tree.
  const u = (1 - ease(10.3, 12.48, 11.08)) * (1 - ease(2.2, 6.8, t));
  const dive = 1 - ease(0.4, 4.4, t);
  // 20..23s soft ease-in-out camera shift moving tree cleanly to left (desktop) / upper half (mobile).
  const close = ease(TIMELINE.cameraFrameStart, TIMELINE.cameraFrameEnd, t);
  const lettering = ease(TIMELINE.writingStart, TIMELINE.writingStart + 1.8, t);
  return { u, dive, close, lettering };
}

export const replayMix = () => 0;
