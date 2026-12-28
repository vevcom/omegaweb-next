import { domainContextOf } from '@/app/domainContextOfRequest'
import type { SiteApp } from '@/lib/sites/domainConfig'
import type { NextRequest } from 'next/server'

/** Answers with a file about the app of the site the request came to, and 404 where there is nothing to say. */
export function associationResponse(request: NextRequest, fileOf: (app: SiteApp) => object | null): Response {
    const app = domainContextOf(request).hostApp()
    const file = app && fileOf(app)
    if (!file) return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain' } })
    return Response.json(file, { headers: { 'Cache-Control': 'public, max-age=3600' } })
}
