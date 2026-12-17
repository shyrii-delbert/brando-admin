import test from 'node:test';
import assert from 'node:assert/strict';
import { matchImageUrl } from '../src/utils/image.ts';
import { formatExifEntries } from '../src/utils/exif.ts';

test('matchImageUrl falls back cleanly across lower/higher levels including 480p', () => {
  const only480 = {
    id: '1',
    objectPath: 'https://cdn/origin.webp',
    sha256: 'abc',
    proxied: { '480p': 'https://cdn/480p.webp' },
  };
  assert.equal(matchImageUrl(only480, 'lower', '720p'), 'https://cdn/480p.webp');
  assert.equal(matchImageUrl(only480, 'higher', '720p'), 'https://cdn/origin.webp');
});

test('formatExifEntries deduplicates camera manufacturer and formats shutter/aperture', () => {
  const entries = formatExifEntries({
    manufacturer: 'SONY',
    model: 'SONY ILCE-7M4',
    focalLength: '35',
    fNumber: '1.8',
    exposureTime: '0.004',
    iso: '100',
  });
  const byLabel = Object.fromEntries(entries.map((e) => [e.label, e.value]));
  assert.equal(byLabel['相机'], 'SONY ILCE-7M4');
  assert.equal(byLabel['焦距'], '35mm');
  assert.equal(byLabel['光圈'], 'f/1.8');
  assert.equal(byLabel['快门'], '1/250s');
  assert.equal(byLabel['感光度'], 'ISO 100');
});
