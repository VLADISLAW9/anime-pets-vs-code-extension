import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

import { catalog } from './catalog';

function pngSize(path: string) {
  const bytes = readFileSync(resolve('assets', path));
  assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}
describe('catalog assets', () => {
  it('Should provide every configured animation with matching transparent sprite dimensions', () => {
    assert.equal(
      new Set(catalog.characters.map((character) => character.id)).size,
      catalog.characters.length
    );
    for (const character of catalog.characters) {
      for (const animation of Object.values(character.animations)) {
        assert.deepEqual(pngSize(animation.spriteSheet), [
          character.frameWidth * animation.frames,
          character.frameHeight
        ]);
        const bytes = readFileSync(resolve('assets', animation.spriteSheet));
        assert.equal(bytes[25], 6, 'Sprite must use RGBA color');
        assert.ok(
          readFileSync(resolve('assets', animation.gif)).subarray(0, 3).equals(Buffer.from('GIF'))
        );
      }
      assert.deepEqual(pngSize(character.preview), [character.frameWidth, character.frameHeight]);
    }
  });
  it('Should provide all configured backgrounds with an in-image ground surface', () => {
    for (const background of catalog.backgrounds) {
      assert.deepEqual(pngSize(background.image), [background.width, background.height]);
      assert.ok(background.groundY > 0 && background.groundY <= background.height);
    }
  });
});
