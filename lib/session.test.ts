import assert from 'node:assert/strict';
import test from 'node:test';

import { seal, unseal } from './session.ts';

process.env.AUTH_SECRET = 'a-test-secret-long-enough-to-pass-the-check';

const future = Math.floor(Date.now() / 1000) + 60;
const session = { sub: '1234567890', name: 'Rastin', email: 'r@example.com', exp: future };

test('a sealed session comes back whole', () => {
    assert.deepEqual(unseal(seal(session)), session);
});

test('a changed byte is rejected, not repaired', () => {
    const sealed = seal(session);
    const body = sealed.slice(0, sealed.indexOf('.'));
    const forged = Buffer.from(JSON.stringify({ ...session, sub: '999' })).toString('base64url');
    assert.equal(unseal(`${forged}.${sealed.slice(sealed.indexOf('.') + 1)}`), null);
    assert.equal(unseal(`${body}.x${sealed.slice(sealed.indexOf('.') + 1)}`), null);
});

test('another secret cannot open this cookie', () => {
    const sealed = seal(session);
    process.env.AUTH_SECRET = 'a-different-secret-also-long-enough-here';
    assert.equal(unseal(sealed), null);
    process.env.AUTH_SECRET = 'a-test-secret-long-enough-to-pass-the-check';
});

test('expired, shapeless and unusable ids are refused', () => {
    assert.equal(unseal(seal({ ...session, exp: 1 })), null);
    assert.equal(unseal(''), null);
    assert.equal(unseal('not-a-cookie'), null);
    assert.equal(unseal(seal({ ...session, sub: "x' || 1" })), null);
});
