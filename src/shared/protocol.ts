import { z } from 'zod';

import { catalog, reactionNames } from './catalog';

export const settingsSchema = z.object({
  background: z
    .string()
    .refine((id) => id === 'none' || catalog.backgrounds.some((item) => item.id === id))
    .default('japanese-room'),
  size: z.number().int().min(32).max(192).default(96),
  speed: z.number().min(0.25).max(3).default(1),
  dialogues: z.boolean().default(true),
  reactions: z.boolean().default(true),
  idleSeconds: z.number().int().min(30).max(900).default(120)
});
export const petSchema = z.object({
  id: z.string().min(1).max(100),
  species: z.string().refine((id) => catalog.characters.some((c) => c.id === id)),
  name: z.string().trim().min(1).max(32),
  x: z.number().min(0).max(1).default(0.5)
});
export const stateSchema = z.object({
  version: z.literal(1).default(1),
  settings: settingsSchema.default(() => settingsSchema.parse({})),
  pets: z
    .array(petSchema)
    .max(20)
    .refine((pets) => new Set(pets.map((pet) => pet.id)).size === pets.length)
    .default([])
});
export type Settings = z.infer<typeof settingsSchema>;
export type Pet = z.infer<typeof petSchema>;
export type State = z.infer<typeof stateSchema>;
export const defaultState = (): State =>
  stateSchema.parse({ pets: [{ id: 'first-naruto', species: 'naruto', name: 'Naruto', x: 0.3 }] });
export const clientMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ready') }),
  z.object({ type: z.literal('activity') }),
  z.object({ type: z.literal('openPanel') }),
  z.object({ type: z.literal('add'), pet: petSchema }),
  z.object({ type: z.literal('remove'), id: z.string() }),
  z.object({ type: z.literal('rename'), id: z.string(), name: z.string().trim().min(1).max(32) }),
  z.object({ type: z.literal('move'), id: z.string(), x: z.number().min(0).max(1) }),
  z.object({ type: z.literal('settings'), patch: settingsSchema.partial() })
]);
export type ClientMessage = z.infer<typeof clientMessageSchema>;
export const hostMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('state'), state: stateSchema, revision: z.number() }),
  z.object({ type: z.literal('runtime'), active: z.boolean(), idle: z.boolean() }),
  z.object({ type: z.literal('reaction'), event: z.enum(reactionNames) }),
  z.object({ type: z.literal('error'), message: z.string() })
]);
export type HostMessage = z.infer<typeof hostMessageSchema>;
export function applyMessage(state: State, message: ClientMessage): State {
  switch (message.type) {
    case 'add':
      return state.pets.length >= 20 || state.pets.some((p) => p.id === message.pet.id)
        ? state
        : { ...state, pets: [...state.pets, message.pet] };
    case 'remove':
      return { ...state, pets: state.pets.filter((p) => p.id !== message.id) };
    case 'rename':
      return {
        ...state,
        pets: state.pets.map((p) => (p.id === message.id ? { ...p, name: message.name } : p))
      };
    case 'move':
      return {
        ...state,
        pets: state.pets.map((p) => (p.id === message.id ? { ...p, x: message.x } : p))
      };
    case 'settings':
      return { ...state, settings: { ...state.settings, ...message.patch } };
    case 'ready':
    case 'activity':
    case 'openPanel':
      return state;
  }
}
