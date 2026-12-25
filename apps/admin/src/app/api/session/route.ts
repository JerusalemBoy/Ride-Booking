import { accessToken, callApi, clearTokens, saveTokens } from '@/lib/session';

export async function POST(req: Request) {
  const r = await callApi('/auth/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: await req.text() }).catch(() => null);
  if (!r) return Response.json({ error: { code: 'OFFLINE', message: 'The API is not reachable. Try again in a moment.' } }, { status: 502 });
  const json = await r.json();
  if (!r.ok) return Response.json(json, { status: r.status });
  if (json.data.mfa_required) return Response.json(json);
  await saveTokens(json.data);
  return Response.json({ data: { mfa_required: false } });
}
export async function DELETE() {
  const token = await accessToken();
  if (token) await callApi('/auth/logout', { method: 'POST', headers: { authorization: `Bearer ${token}` } }).catch(() => null);
  await clearTokens();
  return Response.json({ data: null });
}
