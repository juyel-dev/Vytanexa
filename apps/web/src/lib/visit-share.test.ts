import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chambersTabUrl, visitShareText, whatsappShareUrl } from './visit-share.ts';

test('empty lines are dropped and the text is fully encoded', () => {
  const text = visitShareText(['Dr. A & B', null, '', 'Road #1']);
  assert.equal(text, 'Dr. A & B\nRoad #1');
  assert.equal(whatsappShareUrl(text), 'https://wa.me/?text=Dr.%20A%20%26%20B%0ARoad%20%231');
});

test('the shared link opens the chambers tab', () => {
  assert.equal(chambersTabUrl('https://x.test/doctors/a'), 'https://x.test/doctors/a?tab=chambers');
});
