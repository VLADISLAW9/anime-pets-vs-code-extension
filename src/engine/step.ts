import type { AnimationName, Background, Character, Reaction } from '../shared/catalog';

export interface Frame {
  bubble: string;
  bubbleRemaining: number;
  direction: -1 | 1;
  remaining: number;
  state: AnimationName;
  x: number;
}
export const clamp = (value: number, max: number) => Math.max(0, Math.min(Math.max(0, max), value));
export const initialFrame = (x: number): Frame => ({
  x,
  direction: 1,
  state: 'idle',
  remaining: 2,
  bubble: '',
  bubbleRemaining: 0
});
export function step(
  frame: Frame,
  character: Character,
  width: number,
  size: number,
  speed: number,
  seconds: number,
  idle: boolean,
  random = Math.random
): Frame {
  const dt = Math.min(0.1, Math.max(0, seconds));
  let { x, direction, state, remaining } = frame;
  remaining -= dt;
  if (idle) {
    state = 'sleep';
    remaining = 1;
  } else if (remaining <= 0) {
    const entries = Object.entries(character.behavior.weights) as [AnimationName, number][];
    let roll = random() * entries.reduce((sum, [, weight]) => sum + weight, 0);
    state =
      entries.find(([, weight]) => {
        roll -= weight;
        return roll < 0;
      })?.[0] ?? 'idle';
    remaining =
      character.behavior.holdMin +
      random() * (character.behavior.holdMax - character.behavior.holdMin);
    if (random() < 0.35) direction = direction === 1 ? -1 : 1;
  }
  const max = Math.max(0, width - size);
  if (state === 'walk' || state === 'run') {
    x += direction * character.behavior.speed * speed * (state === 'run' ? 1.8 : 1) * dt;
    if (x >= max) direction = -1;
    if (x <= 0) direction = 1;
  }
  return {
    ...frame,
    x: clamp(x, max),
    direction,
    state,
    remaining,
    bubbleRemaining: Math.max(0, frame.bubbleRemaining - dt)
  };
}
export function react(
  frame: Frame,
  character: Character,
  event: Reaction,
  random = Math.random
): Frame {
  const choices = character.dialogue[event];
  return {
    ...frame,
    state: event === 'errors' ? 'idle' : 'happy',
    remaining: 3,
    bubble: choices[Math.floor(random() * choices.length)],
    bubbleRemaining: 4
  };
}
export function sceneLayout(background: Background | undefined, width: number, height: number) {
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
    ground: Math.min(height * 0.4, (background.height - background.groundY) * scale)
  };
}
