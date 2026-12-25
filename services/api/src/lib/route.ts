import { Router, type Request, type RequestHandler, type Response } from 'express';
import { z } from 'zod';
import { one, pool, verifyAccess, type Audience } from '@navuka/config';
import { ApiError, forbidden } from './errors.ts';

export interface AuthUser { id: string; audience: Audience; family: string; permissions: Set<string> }

type Schema = z.ZodObject<any>;
type Out<S> = S extends z.ZodType ? z.infer<S> : undefined;

export interface RouteSpec<P extends Schema | undefined, Q extends Schema | undefined, B extends z.ZodType | undefined> {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;                       // Express style: /rides/:id
  tag: string;
  summary: string;
  description?: string;
  auth: Audience | 'any' | null;      // null means public
  permission?: string;                // administrators only
  params?: P;
  query?: Q;
  body?: B;
  status?: number;
  upload?: string;                    // documentation only: name of the multipart file field
  before?: RequestHandler[];
}

export interface Ctx<P, Q, B> { params: P; query: Q; body: B; user: AuthUser; req: Request; res: Response }

export const registry: RouteSpec<any, any, any>[] = [];
export const router: Router = Router();

export class Paged<T> {
  readonly items: T[];
  readonly meta: { page: number; per_page: number; total: number };
  constructor(items: T[], meta: { page: number; per_page: number; total: number }) {
    this.items = items;
    this.meta = meta;
  }
}
export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(20),
});
export const idParams = z.object({ id: z.uuid() });

async function authenticate(req: Request, spec: RouteSpec<any, any, any>): Promise<AuthUser> {
  const header = req.headers.authorization ?? '';
  const unauthorized = new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  if (!header.startsWith('Bearer ')) throw unauthorized;
  const claims = await verifyAccess(header.slice(7)).catch(() => { throw unauthorized; });

  // Read on every request, so a suspension or a role change takes effect at once.
  const row = await one<{ status: string; permissions: string[] }>(pool, `
    SELECT u.status, coalesce(array_agg(rp.permission_code) FILTER (WHERE rp.permission_code IS NOT NULL), '{}') AS permissions
    FROM users u LEFT JOIN admins a ON a.user_id = u.id AND $2 = 'admin'
    LEFT JOIN role_permissions rp ON rp.role_code = a.role_code
    WHERE u.id = $1 GROUP BY u.id`, [claims.userId, claims.audience]);
  if (!row || row.status === 'deleted') throw unauthorized;
  if (row.status === 'suspended') throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended. Contact support.');

  if (spec.auth !== 'any' && spec.auth !== claims.audience) throw forbidden();
  const permissions = new Set(row.permissions);
  if (spec.permission && !permissions.has(spec.permission)) throw forbidden('Your role does not allow this.');
  return { id: claims.userId, audience: claims.audience, family: claims.family, permissions };
}

function parse(schema: z.ZodType | undefined, value: unknown, where: string): any {
  if (!schema) return undefined;
  const r = schema.safeParse(value ?? {});
  if (r.success) return r.data;
  throw new ApiError(422, 'VALIDATION_FAILED', 'Some of the information is missing or not valid.',
    r.error.issues.map((i) => ({ in: where, field: i.path.join('.'), message: i.message })));
}

/** Declares an endpoint once: validation, access control, the response envelope and OpenAPI all come from it. */
export function route<P extends Schema | undefined = undefined, Q extends Schema | undefined = undefined, B extends z.ZodType | undefined = undefined>(
  spec: RouteSpec<P, Q, B>,
  handler: (ctx: Ctx<Out<P>, Out<Q>, Out<B>>) => Promise<unknown>,
): void {
  registry.push(spec);
  const run: RequestHandler = async (req, res) => {
    const user = spec.auth === null ? (undefined as unknown as AuthUser) : await authenticate(req, spec);
    const result = await handler({
      params: parse(spec.params, req.params, 'path'),
      query: parse(spec.query, req.query, 'query'),
      body: parse(spec.body, req.body, 'body'),
      user, req, res,
    });
    if (res.headersSent) return;
    res.status(spec.status ?? 200);
    if (result instanceof Paged) res.json({ data: result.items, meta: result.meta });
    else res.json({ data: result ?? null });
  };
  router[spec.method](spec.path, ...(spec.before ?? []), run);
}
