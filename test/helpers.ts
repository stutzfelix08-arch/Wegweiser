import { generateKeyPairSync, sign } from 'node:crypto';

/** Erzeugt ein Ed25519-Schlüsselpaar wie bei Discord (Public Key als Hex). */
export function createTestKeys() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const jwk = publicKey.export({ format: 'jwk' }) as { x: string };
  const publicKeyHex = Buffer.from(jwk.x, 'base64url').toString('hex');
  return {
    publicKeyHex,
    signBody(body: string, timestamp = Math.floor(Date.now() / 1000).toString()) {
      const signature = sign(null, Buffer.from(timestamp + body), privateKey).toString('hex');
      return { signature, timestamp };
    },
  };
}
