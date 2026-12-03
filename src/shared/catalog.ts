import { z } from 'zod';

import data from '../../assets/catalog.json';

export const animationNames = ['idle', 'walk', 'run', 'sleep', 'happy'] as const;
export type AnimationName = (typeof animationNames)[number];
export const reactionNames = ['click', 'save', 'errors', 'fixed', 'welcome'] as const;
export type Reaction = (typeof reactionNames)[number];
const localPath = z.string().regex(/^[\w/-]+\.(png|gif)$/);
const animation = z.object({
  spriteSheet: localPath,
  gif: localPath,
  frames: z.number().int().positive(),
  fps: z.number().positive(),
  loop: z.boolean()
});
const characterSchema = z.object({
  id: z.string(),
  name: z.string(),
  preview: localPath,
  frameWidth: z.number().positive(),
  frameHeight: z.number().positive(),
  footY: z.number().positive(),
  animations: z.object({
    idle: animation,
    walk: animation,
    run: animation,
    sleep: animation,
    happy: animation
  }),
  behavior: z.object({
    speed: z.number().nonnegative(),
    weights: z.object({
      idle: z.number(),
      walk: z.number(),
      run: z.number(),
      sleep: z.number(),
      happy: z.number()
    }),
    holdMin: z.number().positive(),
    holdMax: z.number().positive()
  }),
  dialogue: z.object({
    click: z.array(z.string()).nonempty(),
    save: z.array(z.string()).nonempty(),
    errors: z.array(z.string()).nonempty(),
    fixed: z.array(z.string()).nonempty(),
    welcome: z.array(z.string()).nonempty()
  })
});
export const catalog = z
  .object({
    characters: z.array(characterSchema),
    backgrounds: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        image: localPath,
        width: z.number().positive(),
        height: z.number().positive(),
        groundY: z.number().positive()
      })
    )
  })
  .parse(data);
export type Character = z.infer<typeof characterSchema>;
export type Background = (typeof catalog.backgrounds)[number];
export const charactersById = new Map(
  catalog.characters.map((character) => [character.id, character])
);
