import test from 'node:test';
import assert from 'node:assert';
import { checkPasswordRules } from '../utils/passwordRules';

test('Password validation - rejects passwords shorter than 8 characters', () => {
  const result = checkPasswordRules('Ab1');
  assert.strictEqual(result.minLength, false);
  assert.strictEqual(result.allValid, false);
});

test('Password validation - rejects passwords with no letter', () => {
  const result = checkPasswordRules('12345678');
  assert.strictEqual(result.hasLetter, false);
  assert.strictEqual(result.allValid, false);
});

test('Password validation - rejects passwords with no number', () => {
  const result = checkPasswordRules('abcdefgh');
  assert.strictEqual(result.hasNumber, false);
  assert.strictEqual(result.allValid, false);
});

test('Password validation - rejects password identical to default starting password', () => {
  const result = checkPasswordRules('Prayatna2026!');
  assert.strictEqual(result.differsFromStarting, false);
  assert.strictEqual(result.allValid, false);
});

test('Password validation - rejects password identical to custom starting password', () => {
  const result = checkPasswordRules('MyInitialSecret1', 'MyInitialSecret1');
  assert.strictEqual(result.differsFromStarting, false);
  assert.strictEqual(result.allValid, false);
});

test('Password validation - accepts valid new password', () => {
  const result = checkPasswordRules('SuperHacker2026!', 'Prayatna2026!');
  assert.strictEqual(result.minLength, true);
  assert.strictEqual(result.hasLetter, true);
  assert.strictEqual(result.hasNumber, true);
  assert.strictEqual(result.differsFromStarting, true);
  assert.strictEqual(result.allValid, true);
});
