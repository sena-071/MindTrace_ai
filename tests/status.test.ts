import assert from 'node:assert/strict';
import test from 'node:test';
import { getStatus, analyze } from '../src/lib/client/api.ts';

test('a lost status read retries once, but live submissions never auto-repeat', async () => {
  const original = globalThis.fetch;
  const calls: string[] = [];
  try {
    globalThis.fetch = async (url, init) => {
      calls.push(String(url));
      assert.equal(init?.cache, 'no-store');
      assert.equal(init?.redirect, 'error');
      throw new TypeError('Disconnected');
    };
    await assert.rejects(getStatus(), { code: 'NETWORK_ERROR' });
    await assert.rejects(analyze({ mode: 'live', text: 'Neutral test material' }), { code: 'NETWORK_ERROR' });
    assert.deepEqual(calls, ['/api/status', '/api/status', '/api/analyze']);
    await assert.rejects(getStatus(AbortSignal.abort()), { code: 'CANCELLED' });
    assert.equal(calls.length, 3);
  } finally {
    globalThis.fetch = original;
  }
});
