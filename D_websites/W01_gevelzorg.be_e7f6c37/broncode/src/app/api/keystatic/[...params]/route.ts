import { makeRouteHandler } from '@keystatic/next/route-handler';
import config from '../../../../../keystatic.config';
import { cmsEnabled } from '@/lib/cms';
const handlers = makeRouteHandler({ config });
export async function GET(request: Request) {
  return cmsEnabled()
    ? handlers.GET(request)
    : Response.json({ error: 'Beheer is uitgeschakeld.' }, { status: 404 });
}
export async function POST(request: Request) {
  return cmsEnabled()
    ? handlers.POST(request)
    : Response.json({ error: 'Beheer is uitgeschakeld.' }, { status: 404 });
}
