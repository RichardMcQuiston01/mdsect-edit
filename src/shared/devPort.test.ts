import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseDevPort } from './devPort.ts';

describe('parseDevPort', () => {
  it('uses the default port when the value is missing or blank', () => {
    assert.deepEqual(parseDevPort(undefined), { ok: true, value: null });
    assert.deepEqual(parseDevPort('  '), { ok: true, value: null });
  });

  it('reads a port number', () => {
    assert.deepEqual(parseDevPort(' 5180 '), { ok: true, value: 5180 });
  });

  it('refuses values that are not a usable port', () => {
    for (const value of ['abc', '51.8', '-1', '80', '70000', '0x1F90']) {
      const parsed = parseDevPort(value);
      assert.ok(!parsed.ok, value);
      assert.match(parsed.error, /MDSECT_DEV_PORT/);
    }
  });
});
