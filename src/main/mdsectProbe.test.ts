import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { probeMdsect, sampleDoc } from './mdsectProbe.ts';

describe('probeMdsect', () => {
  it('reads the title and sections of the sample', () => {
    const result = probeMdsect();
    assert.ok(result.ok, result.ok ? '' : result.error);
    assert.equal(result.value.title, 'Sample');
    assert.deepEqual(result.value.sections, [
      { text: 'Overview', slug: 'overview' },
      { text: 'Usage', slug: 'usage' },
    ]);
  });

  it('keeps LF line endings through a round trip', () => {
    const result = probeMdsect(sampleDoc('\n'));
    assert.ok(result.ok);
    assert.equal(result.value.eol, 'LF');
    assert.equal(result.value.roundTrips, true);
  });

  it('keeps CRLF line endings through a round trip', () => {
    const result = probeMdsect(sampleDoc('\r\n'));
    assert.ok(result.ok);
    assert.equal(result.value.eol, 'CRLF');
    assert.equal(result.value.roundTrips, true);
  });

  it('returns an error instead of throwing on bad input', () => {
    const result = probeMdsect('no title here');
    assert.equal(result.ok, false);
  });
});
