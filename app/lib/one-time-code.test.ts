import assert from "node:assert/strict";
import { test } from "node:test";
import {
  generateVerificationCode,
  hashVerificationCode,
  verifyVerificationCode,
} from "./one-time-code.ts";

test("generates six-digit codes, including values with leading zeroes", () => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    assert.match(generateVerificationCode(), /^\d{6}$/);
  }
});

test("verification code hashes are secret-keyed and challenge-specific", async () => {
  const secret = "test-secret-with-more-than-thirty-two-characters";
  const hash = await hashVerificationCode("challenge-a", "012345", secret);

  assert.equal(await verifyVerificationCode("challenge-a", "012345", hash, secret), true);
  assert.equal(await verifyVerificationCode("challenge-a", "012346", hash, secret), false);
  assert.equal(await verifyVerificationCode("challenge-b", "012345", hash, secret), false);
  assert.equal(await verifyVerificationCode("challenge-a", "12345x", hash, secret), false);
});
