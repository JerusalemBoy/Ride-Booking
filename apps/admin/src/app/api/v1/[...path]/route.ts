import { accessToken, callApi } from '@/lib/session';

/** Passes dashboard requests to the API with the session's token added. Only the paths the dashboard uses. */
async function forward(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (!['admin', 'me'].includes(path[0] ?? '') || path.some((p) => p === '..' || p === '.')) return Response.json({ error: { code: 'NOT_FOUND', message: 'Not found.' } }, { status: 404 });
  const token = await accessToken();
  if (!token) return Response.json({ error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' } }, { status: 401 });
  const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await req.text();
  const r = await callApi(`/${path.map(encodeURIComponent).join('/')}${new URL(req.url).search}`, { method: req.method, headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body || undefined }).catch(() => null);
  if (!r) return Response.json({ error: { code: 'OFFLINE', message: 'The API is not reachable. Try again in a moment.' } }, { status: 502 });
  return new Response(r.body, { status: r.status, headers: { 'content-type': r.headers.get('content-type') ?? 'application/json', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
}
export { forward as GET, forward as POST, forward as PUT, forward as PATCH };
