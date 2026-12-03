import type { MutableRefObject } from 'react';

import { useEffect } from 'react';

import type { Reaction } from '../shared/catalog';
import type { State } from '../shared/protocol';

import { charactersById } from '../shared/catalog';
import { assetUrl } from './bridge';
import { useScene } from './use-scene';

export const Scene = ({
  state,
  active,
  idle,
  reaction
}: {
  state: State;
  active: boolean;
  idle: boolean;
  reaction: MutableRefObject<(event: Reaction) => void>;
}) => {
  const scene = useScene(state, active, idle);
  useEffect(() => {
    reaction.current = scene.reaction;
    return () => {
      reaction.current = () => {};
    };
  }, [reaction, scene.reaction]);
  return (
    <div
      ref={scene.element}
      aria-label='Интерактивная сцена Anime Pets'
      className='scene'
      data-paused={!active}
    >
      {scene.background ? (
        <img
          style={{
            width: scene.layout.width,
            height: scene.layout.height,
            left: scene.layout.left,
            top: scene.layout.top
          }}
          alt=''
          className='background'
          src={assetUrl(scene.background.image)}
        />
      ) : (
        <div className='plain-ground' />
      )}
      {state.pets.length === 0 ? (
        <p className='empty-scene'>Добавьте персонажа из каталога</p>
      ) : null}
      {state.pets.map((pet) => {
        const character = charactersById.get(pet.species)!;
        return (
          <button
            key={pet.id}
            ref={(node) => {
              if (node) scene.nodes.current.set(pet.id, node);
              else scene.nodes.current.delete(pet.id);
            }}
            style={{
              width: scene.size,
              height: (scene.size * character.frameHeight) / character.frameWidth,
              bottom:
                scene.layout.ground -
                ((character.frameHeight - character.footY) / character.frameWidth) * scene.size
            }}
            aria-label={`${pet.name}: нажмите, чтобы порадовать, или перетащите`}
            className='pet'
            title={pet.name}
            onClick={(event) => {
              if (event.detail === 0) scene.click(pet.id);
            }}
            onLostPointerCapture={(event) => scene.pointerEnd(event, true)}
            onPointerCancel={(event) => scene.pointerEnd(event, true)}
            onPointerDown={(event) => scene.pointerDown(event, pet.id)}
            onPointerMove={scene.pointerMove}
            onPointerUp={(event) => scene.pointerEnd(event)}
          >
            <span hidden className='bubble' />
            <span className='sprite' />
            <span className='pet-name'>{pet.name}</span>
          </button>
        );
      })}
      {!active ? (
        <span className='scene-status'>Пауза</span>
      ) : idle ? (
        <span className='scene-status'>Тихий час</span>
      ) : null}
    </div>
  );
};
