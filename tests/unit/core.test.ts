import { describe, expect, it } from 'vitest';
import { decrypt, encrypt, hashPassword, rideOtp, totpCode, verifyPassword, verifyTotp } from '@navuka/config';
import { canTransition, distanceMetres, pathLength, pointAlong, type Path } from '@navuka/shared';
import { openApiDocument, registry, scoreCandidate } from '@navuka/api';

describe('security helpers', () => {
  it('matches the RFC 6238 test vectors', () => {
    const secret = '3132333435363738393031323334353637383930';
    for (const [time, code] of [[59, '287082'], [1111111109, '081804'], [1234567890, '005924'], [2000000000, '279037']] as const) expect(totpCode(secret, Math.floor(time / 30))).toBe(code);
    expect(verifyTotp(secret, totpCode(secret))).not.toBeNull();
    expect(verifyTotp(secret, totpCode(secret, 1))).toBeNull();
  });
  it('encrypts with authentication', () => {
    const sealed = encrypt('secret');
    expect(decrypt(sealed)).toBe('secret');
    expect(() => decrypt(sealed.slice(0, -4) + 'AAA=')).toThrow();
  });
  it('hashes passwords with a salt', async () => {
    const h = await hashPassword('a');
    expect(h).not.toBe(await hashPassword('a'));
    expect(await verifyPassword('a', h)).toBe(true);
    expect(await verifyPassword('b', h)).toBe(false);
  });
  it('gives each ride a stable four-digit code', () => {
    expect(rideOtp('x')).toMatch(/^\d{4}$/);
    expect(rideOtp('x')).toBe(rideOtp('x'));
  });
});

describe('ride states and geography', () => {
  it('allows only listed moves', () => {
    expect(canTransition('searching', 'driver_assigned')).toBe(true);
    expect(canTransition('requested', 'completed')).toBe(false);
    expect(canTransition('in_progress', 'cancelled')).toBe(false);
  });
  it('measures distance and walks a path to its end', () => {
    expect(distanceMetres({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(111_195, -2);
    const path: Path = [[0, 0], [0, 0.01], [0.01, 0.01]];
    expect(pointAlong(path, pathLength(path) / 2).point.lng).toBeCloseTo(0.01, 4);
    expect(pointAlong(path, 1e9).point).toEqual({ lat: 0.01, lng: 0.01 });
  });
  it('prefers a near driver, then rating and waiting time', () => {
    expect(scoreCandidate(120, 4, 0)).toBeLessThan(scoreCandidate(400, 5, 3600));
    expect(scoreCandidate(120, 5, 0)).toBeLessThan(scoreCandidate(120, 3, 0));
  });
});

describe('API description', () => {
  it('covers every route', () => {
    const paths = Object.values(openApiDocument().paths ?? {}).flatMap((p) => Object.keys(p as object));
    expect(paths).toHaveLength(registry.length);
    expect(new Set(registry.map((r) => `${r.method} ${r.path}`)).size).toBe(registry.length);
  });
  it('asks for a permission on every administrator route', () => {
    expect(registry.filter((r) => r.path.startsWith('/admin') && !(r.auth === 'admin' && r.permission))).toEqual([]);
  });
});
