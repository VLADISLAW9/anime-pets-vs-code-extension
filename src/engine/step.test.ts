import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { catalog } from '../shared/catalog';
import { initialFrame, react, sceneLayout, step } from './step';

const character = catalog.characters[0];
describe('step', () => {
  it('Should move at elapsed-time speed and reflect at scene boundaries', () => {
    const walking = { ...initialFrame(10), state: 'walk' as const };
    assert.equal(step(walking, character, 400, 96, 1, 0.1, false).x, 14.2);
    const atEdge = step({ ...walking, x: 303 }, character, 400, 96, 1, 0.1, false);
    assert.equal(atEdge.x, 304);
    assert.equal(atEdge.direction, -1);
    assert.equal(
      step({ ...walking, x: 0, direction: -1 }, character, 400, 96, 1, 0.1, false).direction,
      1
    );
  });
  it('Should choose every configured animation without engine-specific species rules', () => {
    for (const species of catalog.characters) {
      let total = 0;
      const sum = Object.values(species.behavior.weights).reduce((a, b) => a + b, 0);
      for (const [animation, weight] of Object.entries(species.behavior.weights)) {
        const roll = (total + weight / 2) / sum;
        assert.equal(
          step({ ...initialFrame(0), remaining: 0 }, species, 400, 96, 1, 0.1, false, () => roll)
            .state,
          animation
        );
        total += weight;
      }
    }
  });
  it('Should sleep while idle and keep movement clamped when resized smaller than a pet', () => {
    const next = step({ ...initialFrame(250), state: 'run' }, character, 40, 96, 1, 0.1, true);
    assert.equal(next.x, 0);
    assert.equal(next.state, 'sleep');
  });
  it('Should cap a long frame gap to prevent movement jumps', () => {
    const frame = { ...initialFrame(0), state: 'run' as const };
    assert.deepEqual(
      step(frame, character, 400, 96, 1, 120, false),
      step(frame, character, 400, 96, 1, 0.1, false)
    );
  });
  it('Should show individual dialogue and expire the bubble', () => {
    const response = react(initialFrame(30), character, 'save', () => 0);
    assert.equal(response.bubble, character.dialogue.save[0]);
    assert.equal(response.state, 'happy');
    let next = response;
    for (let i = 0; i < 41; i++) next = step(next, character, 400, 96, 1, 0.1, false, () => 0);
    assert.equal(next.bubbleRemaining, 0);
  });
});
describe('sceneLayout', () => {
  it('Should preserve background proportions and align the configured ground across viewport shapes', () => {
    for (const background of catalog.backgrounds)
      for (const [width, height] of [
        [320, 220],
        [1200, 640],
        [3000, 200]
      ]) {
        const layout = sceneLayout(background, width, height);
        assert.ok(
          Math.abs(layout.width / layout.height - background.width / background.height) < 0.0001
        );
        assert.ok(
          Math.abs(
            layout.top +
              (background.groundY * layout.height) / background.height -
              (height - layout.ground)
          ) < 0.0001
        );
        assert.ok(layout.width >= width && layout.height >= height);
      }
  });
});
