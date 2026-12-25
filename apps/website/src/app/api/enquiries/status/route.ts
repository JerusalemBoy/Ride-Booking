import { badBody, readJson, reply, send } from '@/lib/api';

export async function POST(req: Request) {
  const body = await readJson(req);
  return body ? reply(await send(req, 'POST', '/public/enquiries/status', body)) : badBody();
}
