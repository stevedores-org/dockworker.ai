import * as jose from 'jose';

/** Import an RSA private key from PEM for signing. */
export async function importPrivateKey(pem: string): Promise<CryptoKey> {
  return jose.importPKCS8(pem, 'RS256');
}

/** Parse a JWK JSON string into a JWK object. */
export function parseJwk(jwkJson: string): jose.JWK {
  return JSON.parse(jwkJson) as jose.JWK;
}

/** Sign a JWT with RS256. */
export async function signJwt(
  privateKey: CryptoKey,
  payload: jose.JWTPayload,
  issuer: string,
  ttlSeconds: number
): Promise<string> {
  return new jose.SignJWT(payload)
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT', kid: 'automationhub-1' })
    .setIssuer(issuer)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(privateKey);
}

/** Verify a JWT against a JWKS endpoint or known key. */
export async function verifyJwt(token: string, publicKeyJwk: jose.JWK): Promise<jose.JWTPayload> {
  const key = await jose.importJWK(publicKeyJwk, 'RS256');
  const { payload } = await jose.jwtVerify(token, key);
  return payload;
}
