// Token-gated test endpoint (INVITATION-RENDERING-ENGINE §8.1): 404 unless enabled AND the
// bearer token matches. Disabled by unsetting POC_INTERNAL_TOKEN after the runs.
import { connection } from 'next/server';
import { counters } from '../../../lib/data.mjs';
export async function GET(req) {
  await connection(); // always request-time; never prerendered
  const auth = req.headers.get('authorization');
  const token = process.env.POC_INTERNAL_TOKEN;
  if (!token || token.length < 32 || auth !== `Bearer ${token}`) return new Response('Not found', { status: 404 });
  return Response.json(counters, { headers: { 'cache-control': 'no-store' } });
}
