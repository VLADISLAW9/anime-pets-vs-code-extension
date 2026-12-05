import type { AnimationName, Background, Character } from "../shared/catalog";

export interface Frame {
  direction: -1 | 1;
  fallSpeed: number;
  lift: number;
  remaining: number;
  state: "fall" | "held" | AnimationName;
  x: number;
}
export const clamp = (value: number, max: number) =>
  Math.max(0, Math.min(Math.max(0, max), value));
export const initialFrame = (x: number): Frame => ({
  x,
  lift: 0,
  fallSpeed: 0,
  direction: 1,
  state: "idle",
  remaining: 2,
});
export function step(
  frame: Frame,
  character: Character,
  width: number,
  size: number,
  seconds: number,
  random = Math.random,
): Frame {
  const dt = Math.min(0.1, Math.max(0, seconds));
  if (frame.state === "held") return frame;
  if (frame.state === "fall") {
    const gravity = size * 18;
    const lift = Math.max(
      0,
      frame.lift - frame.fallSpeed * dt - (gravity * dt * dt) / 2,
    );
    return {
      ...frame,
      x: clamp(frame.x, width - size),
      lift,
      fallSpeed: lift > 0 ? frame.fallSpeed + gravity * dt : 0,
      state: lift > 0 ? "fall" : "idle",
      remaining: 1,
    };
  }
  let { x, direction, state, remaining } = frame;
  remaining -= dt;
  if (remaining <= 0) {
    const entries = Object.entries(character.behavior.weights) as [
      AnimationName,
      number,
    ][];
    let roll = random() * entries.reduce((sum, [, weight]) => sum + weight, 0);
    state =
      entries.find(([, weight]) => {
        roll -= weight;
        return roll < 0;
      })?.[0] ?? "idle";
    remaining =
      character.behavior.holdMin +
      random() * (character.behavior.holdMax - character.behavior.holdMin);
    if (random() < 0.35) direction = direction === 1 ? -1 : 1;
  }
  const max = Math.max(0, width - size);
  if (state === "walk" || state === "run") {
    x +=
      direction * character.behavior.speed * (state === "run" ? 1.8 : 1) * dt;
    if (x >= max) direction = -1;
    if (x <= 0) direction = 1;
  }
  return {
    ...frame,
    x: clamp(x, max),
    direction,
    state,
    remaining,
  };
}
export const cheer = (frame: Frame): Frame => ({
  ...frame,
  state: "happy",
  remaining: 3,
});
export function sceneLayout(
  background: Background | undefined,
  width: number,
  height: number,
) {
  if (!background) return { width, height, left: 0, top: 0, ground: 18 };
  const scale = Math.max(width / background.width, height / background.height);
  const imageWidth = background.width * scale;
  const imageHeight = background.height * scale;
  // Bottom-aligned cover keeps the ground visible, even in a narrow sidebar.
  return {
    width: imageWidth,
    height: imageHeight,
    left: (width - imageWidth) / 2,
    top:
      height -
      Math.min(height * 0.4, (background.height - background.groundY) * scale) -
      background.groundY * scale,
    ground: Math.min(
      height * 0.4,
      (background.height - background.groundY) * scale,
    ),
  };
}
