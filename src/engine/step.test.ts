import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { catalog } from "../shared/catalog";
import { cheer, initialFrame, sceneLayout, step } from "./step";

const character = catalog.characters[0];
describe("step", () => {
  it("Should move at elapsed-time speed and reflect at scene boundaries", () => {
    const walking = { ...initialFrame(10), state: "walk" as const };
    assert.equal(step(walking, character, 400, 96, 0.1).x, 14.2);
    const atEdge = step({ ...walking, x: 303 }, character, 400, 96, 0.1);
    assert.equal(atEdge.x, 304);
    assert.equal(atEdge.direction, -1);
    assert.equal(
      step({ ...walking, x: 0, direction: -1 }, character, 400, 96, 0.1)
        .direction,
      1,
    );
  });
  it("Should choose every configured animation without engine-specific species rules", () => {
    for (const species of catalog.characters) {
      let total = 0;
      const sum = Object.values(species.behavior.weights).reduce(
        (a, b) => a + b,
        0,
      );
      for (const [animation, weight] of Object.entries(
        species.behavior.weights,
      )) {
        const roll = (total + weight / 2) / sum;
        assert.equal(
          step(
            { ...initialFrame(0), remaining: 0 },
            species,
            400,
            96,
            0.1,
            () => roll,
          ).state,
          animation,
        );
        total += weight;
      }
    }
  });
  it("Should keep movement clamped when resized smaller than a pet", () => {
    const next = step(
      { ...initialFrame(250), state: "run" },
      character,
      40,
      96,
      0.1,
    );
    assert.equal(next.x, 0);
    assert.equal(next.state, "run");
  });
  it("Should cap a long frame gap to prevent movement jumps", () => {
    const frame = { ...initialFrame(0), state: "run" as const };
    assert.deepEqual(
      step(frame, character, 400, 96, 120),
      step(frame, character, 400, 96, 0.1),
    );
  });
  it("Should accelerate a falling pet and land without going below the floor", () => {
    const falling = { ...initialFrame(30), state: "fall" as const, lift: 200 };
    const first = step(falling, character, 400, 96, 0.1);
    const second = step(first, character, 400, 96, 0.1);
    assert.ok(first.lift < falling.lift);
    assert.ok(first.lift - second.lift > falling.lift - first.lift);
    assert.equal(second.x, 30);
    let landed = second;
    for (let i = 0; i < 30 && landed.lift > 0; i++)
      landed = step(landed, character, 400, 96, 0.1);
    assert.equal(landed.lift, 0);
    assert.equal(landed.fallSpeed, 0);
    assert.equal(landed.state, "idle");
  });
  it("Should keep a held pet suspended until released", () => {
    const held = { ...initialFrame(30), state: "held" as const, lift: 150 };
    assert.deepEqual(step(held, character, 400, 96, 1), held);
  });
  it("Should cheer on click without changing position or direction", () => {
    const frame = { ...initialFrame(30), direction: -1 as const };
    assert.deepEqual(cheer(frame), { ...frame, state: "happy", remaining: 3 });
  });
});
describe("sceneLayout", () => {
  it("Should preserve background proportions and align the configured ground across viewport shapes", () => {
    for (const background of catalog.backgrounds)
      for (const [width, height] of [
        [320, 220],
        [1200, 640],
        [3000, 200],
      ]) {
        const layout = sceneLayout(background, width, height);
        assert.ok(
          Math.abs(
            layout.width / layout.height - background.width / background.height,
          ) < 0.0001,
        );
        assert.ok(
          Math.abs(
            layout.top +
              (background.groundY * layout.height) / background.height -
              (height - layout.ground),
          ) < 0.0001,
        );
        assert.ok(layout.width >= width && layout.height >= height);
      }
  });
});
