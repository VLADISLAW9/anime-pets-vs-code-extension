import type { PointerEvent } from 'react';

import { useEvent, useRaf } from '@siberiacancode/reactuse';
import { useEffect, useRef, useState } from 'react';

import type { Frame } from '../engine/step';
import type { Reaction } from '../shared/catalog';
import type { State } from '../shared/protocol';

import { clamp, initialFrame, react, sceneLayout, step } from '../engine/step';
import { catalog, charactersById } from '../shared/catalog';
import { assetUrl, send } from './bridge';

export function useScene(state: State, active: boolean, idle: boolean) {
  const elementRef = useRef<HTMLDivElement>(null);
  const framesRef = useRef(new Map<string, Frame>());
  const nodesRef = useRef(new Map<string, HTMLButtonElement>());
  const [bounds, setBounds] = useState({ width: 400, height: 300 });
  const dragRef = useRef<{
    id: string;
    pointer: number;
    offset: number;
    start: number;
    moved: boolean;
  } | null>(null);
  const lastClickRef = useRef(new Map<string, number>());
  const size = Math.min(state.settings.size, bounds.height * 0.7, bounds.width);
  const background = catalog.backgrounds.find((item) => item.id === state.settings.background);
  const layout = sceneLayout(background, bounds.width, bounds.height);
  useEffect(() => {
    const node = elementRef.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) =>
      setBounds({ width: entry.contentRect.width, height: entry.contentRect.height })
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const renderFrame = useEvent((id: string, frame: Frame) => {
    const node = nodesRef.current.get(id);
    const pet = state.pets.find((item) => item.id === id);
    const character = pet && charactersById.get(pet.species);
    if (!node || !character) return;
    node.style.transform = `translateX(${frame.x}px)`;
    const sprite = node.querySelector<HTMLElement>('.sprite')!;
    if (sprite.dataset.animation !== frame.state) {
      sprite.dataset.animation = frame.state;
      const animation = character.animations[frame.state];
      sprite.style.backgroundImage = `url("${assetUrl(animation.spriteSheet)}")`;
      sprite.style.backgroundSize = `${animation.frames * 100}% 100%`;
      sprite.style.setProperty('--frames', String(animation.frames));
      sprite.style.setProperty(
        '--sheet-end',
        `${(animation.frames / (animation.frames - 1)) * 100}%`
      );
      sprite.style.animationDuration = `${animation.frames / animation.fps}s`;
      sprite.style.animationIterationCount = animation.loop ? 'infinite' : '1';
    }
    sprite.style.transform = `scaleX(${frame.direction})`;
    const bubble = node.querySelector<HTMLElement>('.bubble')!;
    bubble.textContent = frame.bubble;
    bubble.hidden = !state.settings.dialogues || frame.bubbleRemaining <= 0;
    node.dataset.state = frame.state;
  });
  useEffect(() => {
    const ids = new Set(state.pets.map((pet) => pet.id));
    for (const id of framesRef.current.keys())
      if (!ids.has(id)) {
        framesRef.current.delete(id);
        nodesRef.current.delete(id);
        lastClickRef.current.delete(id);
      }
    for (const pet of state.pets) {
      const frame =
        framesRef.current.get(pet.id) ?? initialFrame(pet.x * Math.max(0, bounds.width - size));
      // Host updates to a dragged position synchronize both surfaces without resetting autonomous motion on settings changes.
      const node = nodesRef.current.get(pet.id);
      if (node && node.dataset.savedX !== String(pet.x)) {
        frame.x = pet.x * Math.max(0, bounds.width - size);
        node.dataset.savedX = String(pet.x);
      }
      frame.x = clamp(frame.x, bounds.width - size);
      framesRef.current.set(pet.id, frame);
      renderFrame(pet.id, frame);
    }
    if (dragRef.current && !ids.has(dragRef.current.id)) dragRef.current = null;
  }, [state.pets, bounds.width, size, renderFrame]);
  const priorIdleRef = useRef(idle);
  useEffect(() => {
    if (priorIdleRef.current && !idle)
      for (const frame of framesRef.current.values()) {
        frame.state = 'idle';
        frame.remaining = 0;
      }
    priorIdleRef.current = idle;
  }, [idle]);
  useRaf(
    ({ delta }) => {
      for (const pet of state.pets) {
        const old = framesRef.current.get(pet.id);
        const character = charactersById.get(pet.species);
        if (!old || !character || dragRef.current?.id === pet.id) continue;
        const next = step(
          old,
          character,
          bounds.width,
          size,
          state.settings.speed,
          delta / 1000,
          idle
        );
        framesRef.current.set(pet.id, next);
        renderFrame(pet.id, next);
      }
    },
    { enabled: active && state.pets.length > 0, delay: 1000 / 30 }
  );
  const reaction = useEvent((event: Reaction) => {
    if (!state.settings.reactions || !active) return;
    for (const pet of state.pets) {
      const old = framesRef.current.get(pet.id);
      const character = charactersById.get(pet.species);
      if (!old || !character || dragRef.current?.id === pet.id) continue;
      const next = react(old, character, event);
      framesRef.current.set(pet.id, next);
      renderFrame(pet.id, next);
    }
  });
  function click(id: string) {
    const now = Date.now();
    if (now - (lastClickRef.current.get(id) ?? 0) < 1500) return;
    lastClickRef.current.set(id, now);
    const pet = state.pets.find((item) => item.id === id);
    const frame = framesRef.current.get(id);
    const character = pet && charactersById.get(pet.species);
    if (!frame || !character) return;
    const next = react(frame, character, 'click');
    framesRef.current.set(id, next);
    renderFrame(id, next);
  }
  function pointerDown(event: PointerEvent<HTMLButtonElement>, id: string) {
    if (event.button !== 0 || dragRef.current) return;
    const frame = framesRef.current.get(id);
    const scene = elementRef.current;
    if (!frame || !scene) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      id,
      pointer: event.pointerId,
      offset: event.clientX - scene.getBoundingClientRect().left - frame.x,
      start: event.clientX,
      moved: false
    };
    frame.state = 'idle';
    renderFrame(id, frame);
  }
  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const current = dragRef.current;
    const scene = elementRef.current;
    if (!current || current.pointer !== event.pointerId || !scene) return;
    const frame = framesRef.current.get(current.id);
    if (!frame) return;
    current.moved ||= Math.abs(event.clientX - current.start) > 4;
    const x = clamp(
      event.clientX - scene.getBoundingClientRect().left - current.offset,
      bounds.width - size
    );
    if (x !== frame.x) frame.direction = x > frame.x ? 1 : -1;
    frame.x = x;
    renderFrame(current.id, frame);
  }
  function pointerEnd(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const current = dragRef.current;
    if (!current || current.pointer !== event.pointerId) return;
    dragRef.current = null;
    const frame = framesRef.current.get(current.id);
    if (frame && current.moved)
      send({
        type: 'move',
        id: current.id,
        x: bounds.width > size ? frame.x / (bounds.width - size) : 0
      });
    else if (!cancelled) click(current.id);
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  }
  useEffect(() => {
    if (!active) dragRef.current = null;
  }, [active]);
  return {
    element: elementRef,
    nodes: nodesRef,
    size,
    background,
    layout,
    reaction,
    click,
    pointerDown,
    pointerMove,
    pointerEnd
  };
}
