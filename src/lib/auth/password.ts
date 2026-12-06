import crypto from 'crypto';

const ARGON2_PARAMS = {
  algorithm: 'argon2id' as const,
  memory: 19456,
  passes: 2,
  parallelism: 1,
  tagLength: 32,
};

function argon2Hash(password: string, nonce: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    (crypto as any).argon2(ARGON2_PARAMS.algorithm, {
      message: password,
      nonce,
      parallelism: ARGON2_PARAMS.parallelism,
      tagLength: ARGON2_PARAMS.tagLength,
      memory: ARGON2_PARAMS.memory,
      passes: ARGON2_PARAMS.passes,
    }, (err: Error | null, derivedKey: Buffer) => {
      if (err) reject(err);
      else resolve(Buffer.from(derivedKey));
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const nonce = crypto.randomBytes(16);
  const derived = await argon2Hash(password, nonce);
  return [
    'argon2id',
    `m=${ARGON2_PARAMS.memory}`,
    `t=${ARGON2_PARAMS.passes}`,
    `p=${ARGON2_PARAMS.parallelism}`,
    nonce.toString('base64'),
    derived.toString('base64'),
  ].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    const [algo, mPart, tPart, pPart, nonceB64, hashB64] = stored.split('$');
    if (algo !== 'argon2id' || !nonceB64 || !hashB64) return false;
    const memory = Number(mPart?.split('=')[1] || ARGON2_PARAMS.memory);
    const passes = Number(tPart?.split('=')[1] || ARGON2_PARAMS.passes);
    const parallelism = Number(pPart?.split('=')[1] || ARGON2_PARAMS.parallelism);
    const nonce = Buffer.from(nonceB64, 'base64');
    const expected = Buffer.from(hashB64, 'base64');

    const derived = await new Promise<Buffer>((resolve, reject) => {
      (crypto as any).argon2('argon2id', {
        message: password,
        nonce,
        parallelism,
        tagLength: expected.length,
        memory,
        passes,
      }, (err: Error | null, derivedKey: Buffer) => {
        if (err) reject(err);
        else resolve(Buffer.from(derivedKey));
      });
    });

    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
