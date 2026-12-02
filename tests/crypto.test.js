import test from 'node:test';
import assert from 'node:assert/strict';
import {
  encryptSecret, decryptSecret, maskSecret, hashPassword, verifyPassword, sha256Hex,
} from '../src/lib/crypto.js';

const SECRET = 'unit-test-secret';

test('AES-GCM 加密后可解密，且同一明文两次密文不同', () => {
  const a = encryptSecret('client-id-123', SECRET);
  const b = encryptSecret('client-id-123', SECRET);
  assert.notEqual(a, b);
  assert.equal(decryptSecret(a, SECRET), 'client-id-123');
  assert.equal(decryptSecret(b, SECRET), 'client-id-123');
});

test('错误密钥无法解密', () => {
  const enc = encryptSecret('api-key', SECRET);
  assert.throws(() => decryptSecret(enc, 'another-secret'));
});

test('密文被篡改时校验失败', () => {
  const enc = encryptSecret('api-key', SECRET);
  const tampered = enc.slice(0, -4) + 'AAAA';
  assert.throws(() => decryptSecret(tampered, SECRET));
});

test('maskSecret 保留首尾', () => {
  assert.equal(maskSecret('2958053', 3), '295****053');
  assert.equal(maskSecret('abc'), '****');
});

test('scrypt 密码哈希可验证且不存明文', () => {
  const hash = hashPassword('admin123');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(verifyPassword('admin123', hash), true);
  assert.equal(verifyPassword('wrong', hash), false);
});

test('sha256Hex 稳定', () => {
  assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
