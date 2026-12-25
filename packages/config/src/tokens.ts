import { jwtVerify, SignJWT } from 'jose';
import { z } from 'zod';
import { env } from './env.ts';

export type Audience = 'passenger' | 'driver' | 'admin';
const claims = z.object({ sub: z.uuid(), aud: z.enum(['passenger', 'driver', 'admin']), fam: z.uuid() });
export interface AccessClaims { userId: string; audience: Audience; family: string }

const key = new TextEncoder().encode(env.JWT_SECRET);
export const ACCESS_SECONDS = 15 * 60;

export const signAccess = (c: AccessClaims): Promise<string> =>
  new SignJWT({ fam: c.family }).setProtectedHeader({ alg: 'HS256' }).setIssuer('navuka').setSubject(c.userId)
    .setAudience(c.audience).setIssuedAt().setExpirationTime(`${ACCESS_SECONDS}s`).sign(key);

export async function verifyAccess(token: string): Promise<AccessClaims> {
  const { payload } = await jwtVerify(token, key, { issuer: 'navuka', algorithms: ['HS256'] });
  const c = claims.parse(payload);
  return { userId: c.sub, audience: c.aud, family: c.fam };
}
