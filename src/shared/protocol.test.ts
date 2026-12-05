import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  applyMessage,
  clientMessageSchema,
  defaultState,
  stateSchema,
} from "./protocol";

describe("protocol", () => {
  it("Should round-trip a customized persistent state", () => {
    let state = defaultState();
    state = applyMessage(state, {
      type: "add",
      pet: { id: "gojo", species: "gojo", name: "Satoru", x: 0.8 },
    });
    state = applyMessage(state, {
      type: "settings",
      patch: { background: "night-tokyo" },
    });
    assert.deepEqual(
      stateSchema.parse(JSON.parse(JSON.stringify(state))),
      state,
    );
  });
  it("Should apply changes from two surfaces without losing roster edits", () => {
    let state = defaultState();
    state = applyMessage(state, {
      type: "settings",
      patch: { background: "sakura-park" },
    });
    state = applyMessage(state, {
      type: "rename",
      id: state.pets[0].id,
      name: "Naruto",
    });
    state = applyMessage(state, { type: "move", id: state.pets[0].id, x: 0.9 });
    assert.equal(state.settings.background, "sakura-park");
    assert.equal(state.pets[0].name, "Naruto");
    assert.equal(state.pets[0].x, 0.9);
    assert.equal(
      applyMessage(state, { type: "remove", id: state.pets[0].id }).pets.length,
      0,
    );
  });
  it("Should reject malformed messages and unknown assets", () => {
    for (const value of [
      { type: "settings", patch: { background: 123 } },
      { type: "settings", patch: { background: "../../secret" } },
      { type: "move", id: "x", x: -1 },
      { type: "rename", id: "x", name: "  " },
      { type: "add", pet: { id: "x", species: "unknown", name: "x" } },
    ])
      assert.equal(clientMessageSchema.safeParse(value).success, false);
  });
  it("Should discard removed settings while preserving the roster and environment", () => {
    const previous = defaultState();
    const loaded = stateSchema.parse({
      ...previous,
      settings: {
        ...previous.settings,
        size: 192,
        speed: 3,
        dialogues: true,
        reactions: true,
        idleSeconds: 30,
      },
    });
    assert.deepEqual(loaded, previous);
  });
  it("Should enforce the roster limit and ignore duplicate IDs", () => {
    let state = defaultState();
    assert.equal(
      applyMessage(state, { type: "add", pet: state.pets[0] }),
      state,
    );
    for (let i = 0; i < 25; i++)
      state = applyMessage(state, {
        type: "add",
        pet: { ...state.pets[0], id: String(i) },
      });
    assert.equal(state.pets.length, 20);
  });
});
