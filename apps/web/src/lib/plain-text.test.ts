import test from 'node:test';
import assert from 'node:assert/strict';
import { plainAnswerText } from './plain-text.ts';

test('strips bold markers and trailing backslashes', () => {
  assert.equal(plainAnswerText('**সম্ভাব্য কারণ**\nচিকিৎসা\\'), 'সম্ভাব্য কারণ\nচিকিৎসা');
});
test('strips headings and unescapes', () => {
  assert.equal(plainAnswerText('## Title\n\\*note\\*'), 'Title\n*note*');
});
test('keeps plain text and collapses blank runs', () => {
  assert.equal(plainAnswerText('a\n\n\n\nb'), 'a\n\nb');
});
test('strips a backslash followed by a space', () => {
  assert.equal(plainAnswerText('a.\\ b'), 'a. b');
});
