import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedPushEndpoint as ok } from './push-endpoint.ts';

test('accepts real push services', () => {
  assert.equal(ok('https://fcm.googleapis.com/fcm/send/abc123def456'), true);
  assert.equal(ok('https://updates.push.services.mozilla.com/wpush/v2/abcdefgh'), true);
  assert.equal(ok('https://web.push.apple.com/QabcdefGHIJKL'), true);
  assert.equal(ok('https://wns2-par02p.notify.windows.com/w/?token=abc'), true);
  assert.equal(ok('https://fcm.googleapis.com:443/fcm/send/abc123def456'), true);
});

test('rejects arbitrary, internal and tricky hosts', () => {
  for (const e of [
    'https://example.com/push/abcdefghij',
    'https://localhost/abcdefghijklmnop',
    'https://127.0.0.1/abcdefghijklmnop',
    'https://[::1]/abcdefghijklmnop',
    'https://169.254.169.254/latest/meta-data/',
    'https://10.0.0.5/abcdefghijklmnop',
    'https://fcm.googleapis.com.evil.com/fcm/send/abc',
    'https://evilfcm.googleapis.com/fcm/send/abcdefg',
    'https://fcm.googleapis.com@evil.com/fcm/send/abc',
    'https://evil.com\\@fcm.googleapis.com/fcm/send/abc',
    'https://fcm.googleapis.com:8443/fcm/send/abcdefg',
    'https://user:pw@fcm.googleapis.com/fcm/send/abcd',
    'http://fcm.googleapis.com/fcm/send/abcdefghij',
    'https://FCM.googleapis.com/fcm/send/abcdefghij',
    'https://fcm.googleapis.com/fcm/send/abc def',
    'https://a.b.push.apple.com.evil.io/abcdefghij',
    'https://x.y.notify.windows.com/abcdefghijklmn',
    'javascript:alert(1)//https://fcm.googleapis.com/',
    '',
  ]) assert.equal(ok(e), false, e);
  assert.equal(ok(null), false);
  assert.equal(ok(undefined), false);
});
