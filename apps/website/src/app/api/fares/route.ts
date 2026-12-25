import { reply, send } from '@/lib/api';

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  return reply(await send(req, 'GET', `/public/fares?${new URLSearchParams({ from: q.get('from') ?? '', to: q.get('to') ?? '' })}`));
}
