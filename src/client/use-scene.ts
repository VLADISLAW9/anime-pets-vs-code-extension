import type { PointerEvent } from "react";

import { useEvent, useRaf } from "@siberiacancode/reactuse";
import { useEffect, useRef, useState } from "react";

import type { Frame } from "../engine/step";
import type { State } from "../shared/protocol";

import { cheer, clamp, initialFrame, sceneLayout, step } from "../engine/step";
import { catalog, charactersById } from "../shared/catalog";
import { assetUrl, send } from "./bridge";

export function useScene(state: State, active: boolean) {
  const elementRef = useRef<HTMLDivElement>(null);
  const framesRef = useRef(new Map<string, Frame>());
  const nodesRef = useRef(new Map<string, HTMLButtonElement>());
  const [bounds, setBounds] = useState({ width: 400, height: 300 });
  const dragRef = useRef<{
    id: string;
    pointer: number;
    offset: number;
    start: number;
    startY: number;
    initialLift: number;
    moved: boolean;
  } | null>(null);
  const lastClickRef = useRef(new Map<string, number>());
  const size = Math.min(96, bounds.height * 0.7, bounds.width);
  const background = catalog.backgrounds.find(
    (item) => item.id === state.settings.background,
  );
  const layout = sceneLayout(background, bounds.width, bounds.height);
  useEffect(() => {
    const node = elementRef.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) =>
      setBounds({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const renderFrame = useEvent((id: string, frame: Frame) => {
    const node = nodesRef.current.get(id);
    const pet = state.pets.find((item) => item.id === id);
    const character = pet && charactersById.get(pet.species);
    if (!node || !character) return;
    node.style.transform = `translate(${frame.x}px, ${-frame.lift}px)`;
    const shadow = node.querySelector<HTMLElement>(".pet-shadow")!;
    shadow.style.translate = `0 ${frame.lift}px`;
    shadow.style.scale = String(Math.max(0.35, 1 - frame.lift / (size * 5)));
    shadow.style.opacity = String(Math.max(0.15, 1 - frame.lift / (size * 4)));
    const sprite = node.querySelector<HTMLElement>(".sprite")!;
    if (sprite.dataset.animation !== frame.state) {
      sprite.dataset.animation = frame.state;
      const animation = character.animations[frame.state];
      node.style.setProperty(
        "--motion-duration",
        `${animation.frames / animation.fps}s`,
      );
      sprite.style.backgroundImage = `url("${assetUrl(animation.spriteSheet)}")`;
      sprite.style.backgroundSize = `${animation.frames * 100}% 100%`;
      sprite.style.setProperty("--frames", String(animation.frames));
      sprite.style.setProperty(
        "--sheet-end",
        `${(animation.frames / (animation.frames - 1)) * 100}%`,
      );
      sprite.style.animationDuration = `${animation.frames / animation.fps}s`;
      sprite.style.animationIterationCount = animation.loop ? "infinite" : "1";
    }
    sprite.style.transform = `scaleX(${frame.direction})`;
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
        framesRef.current.get(pet.id) ??
        initialFrame(pet.x * Math.max(0, bounds.width - size));
      // Host updates to a dragged position synchronize both surfaces without resetting autonomous motion on settings changes.
      const node = nodesRef.current.get(pet.id);
      if (node && node.dataset.savedX !== String(pet.x)) {
        frame.x = pet.x * Math.max(0, bounds.width - size);
        node.dataset.savedX = String(pet.x);
      }
      frame.x = clamp(frame.x, bounds.width - size);
      frame.lift = clamp(frame.lift, bounds.height - layout.ground - size);
      if (frame.state === "fall" && frame.lift === 0) frame.state = "idle";
      framesRef.current.set(pet.id, frame);
      renderFrame(pet.id, frame);
    }
    if (dragRef.current && !ids.has(dragRef.current.id)) dragRef.current = null;
  }, [
    state.pets,
    bounds.width,
    bounds.height,
    layout.ground,
    size,
    renderFrame,
  ]);
  useRaf(
    ({ delta }) => {
      for (const pet of state.pets) {
        const old = framesRef.current.get(pet.id);
        const character = charactersById.get(pet.species);
        if (!old || !character || dragRef.current?.id === pet.id) continue;
        const next = step(old, character, bounds.width, size, delta / 1000);
        framesRef.current.set(pet.id, next);
        renderFrame(pet.id, next);
      }
    },
    { enabled: active && state.pets.length > 0, delay: 1000 / 30 },
  );
  function click(id: string) {
    const pet = state.pets.find((item) => item.id === id);
    const frame = framesRef.current.get(id);
    const character = pet && charactersById.get(pet.species);
    if (
      !active ||
      !frame ||
      !character ||
      frame.lift > 0 ||
      dragRef.current?.id === id
    )
      return;
    const now = Date.now();
    if (now - (lastClickRef.current.get(id) ?? 0) < 1500) return;
    lastClickRef.current.set(id, now);
    const next = cheer(frame);
    framesRef.current.set(id, next);
    renderFrame(id, next);
  }
  function pointerDown(event: PointerEvent<HTMLButtonElement>, id: string) {
    if (!active || event.button !== 0 || dragRef.current) return;
    const frame = framesRef.current.get(id);
    const scene = elementRef.current;
    if (!frame || !scene) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      id,
      pointer: event.pointerId,
      offset: event.clientX - scene.getBoundingClientRect().left - frame.x,
      start: event.clientX,
      startY: event.clientY,
      initialLift: frame.lift,
      moved: false,
    };
    frame.state = frame.lift > 0 ? "held" : "idle";
    frame.fallSpeed = 0;
    renderFrame(id, frame);
  }
  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const current = dragRef.current;
    const scene = elementRef.current;
    if (!current || current.pointer !== event.pointerId || !scene) return;
    const frame = framesRef.current.get(current.id);
    if (!frame) return;
    const pet = state.pets.find((item) => item.id === current.id);
    const character = pet && charactersById.get(pet.species);
    const canLift = !!character;
    current.moved ||=
      Math.abs(event.clientX - current.start) > 4 ||
      (canLift && Math.abs(event.clientY - current.startY) > 4);
    if (canLift && current.moved) {
      frame.lift = clamp(
        current.initialLift + current.startY - event.clientY,
        bounds.height - layout.ground - size,
      );
      frame.state = frame.lift > 0 ? "held" : "idle";
    }
    const x = clamp(
      event.clientX - scene.getBoundingClientRect().left - current.offset,
      bounds.width - size,
    );
    if (x !== frame.x) frame.direction = x > frame.x ? 1 : -1;
    frame.x = x;
    renderFrame(current.id, frame);
  }
  function pointerEnd(
    event: PointerEvent<HTMLButtonElement>,
    cancelled = false,
  ) {
    const current = dragRef.current;
    if (!current || current.pointer !== event.pointerId) return;
    dragRef.current = null;
    const frame = framesRef.current.get(current.id);
    if (frame) {
      frame.state = frame.lift > 0 ? "fall" : "idle";
      frame.fallSpeed = 0;
      renderFrame(current.id, frame);
    }
    if (frame && current.moved)
      send({
        type: "move",
        id: current.id,
        x: bounds.width > size ? frame.x / (bounds.width - size) : 0,
      });
    else if (!cancelled) click(current.id);
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  }
  useEffect(() => {
    if (!active && dragRef.current) {
      const { id, pointer } = dragRef.current;
      const frame = framesRef.current.get(id);
      if (frame) {
        frame.state = frame.lift > 0 ? "fall" : "idle";
        frame.fallSpeed = 0;
        renderFrame(id, frame);
      }
      dragRef.current = null;
      const node = nodesRef.current.get(id);
      if (node?.hasPointerCapture(pointer)) node.releasePointerCapture(pointer);
    }
  }, [active, renderFrame]);
  return {
    element: elementRef,
    nodes: nodesRef,
    size,
    background,
    layout,
    click,
    pointerDown,
    pointerMove,
    pointerEnd,
  };
}
