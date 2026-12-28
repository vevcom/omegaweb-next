import '@ow-server-only'
import { domainContextOf } from '@/app/domainContextOfRequest'
import { isFromAppOf } from '@/lib/nativeApp/userAgent'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Redirects a sign in to a page of the domain it is on. A phone's browser may open a redirect that comes from
 * another domain, as the login's and Feide's do, in the site's app, which is not signed in. So for a site with an
 * app a browser goes on by a page of this domain instead.
 */
export function redirectInBrowser(request: NextRequest, url: URL): NextResponse {
    return pageInPlaceOfRedirect(request, url) ?? NextResponse.redirect(url)
}

/** The page a browser goes on by in place of a redirect, or null when a redirect does. */
export function pageInPlaceOfRedirect(request: NextRequest, url: URL): NextResponse | null {
    const domain = domainContextOf(request).siteDomain()
    const mayOpenApp = domain?.app && !isFromAppOf(domain, request.headers)
    return mayOpenApp ? goOnFromHere(request, url) : null
}

/**
 * The browser stays for a page that is already on the address it goes to, by its domain and, in Chrome, by whether
 * the app opens it. So the page takes the address first.
 */
function goOnFromHere(request: NextRequest, url: URL): NextResponse {
    const nonce = request.headers.get('content-security-policy')?.match(/'nonce-([^']+)'/)?.[1] ?? ''
    const target = JSON.stringify(url.href).replaceAll('<', '\\u003c')
    const href = url.href.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    return new NextResponse(`<!DOCTYPE html>
<html lang="nb"><title>Logger inn</title><meta name="viewport" content="width=device-width">
<script nonce="${nonce}">
const target = ${target}
if (new URL(target).origin === location.origin) {
    history.replaceState(null, '', target)
    location.reload()
} else location.replace(target)
</script>
<a href="${href}">Fortsett</a></html>
`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
}
