import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { omegaJobAdPages } from '@/app/(omegaweb)/job-ads/config'
import { domainContextOf, redirectUrlFor } from '@/app/domainContextOfRequest'
import { ServerSession } from '@/auth/session/ServerSession'
import { jobAdLinks } from '@/pageKits/jobAds/links'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { ParseError, Smorekopp } from '@/services/error'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

type Context = { params: Promise<{ id: string }> }

/**
 * Where the apply button of a job ad leads: it counts the click and sends the browser on to the ad's stored
 * apply link. A page fetched ahead is no click, so that request is answered without being counted. The address
 * takes nothing but the ad's id, so it cannot be made to lead anywhere else. Where there is no link to follow,
 * it leads to the ad's page, which says why.
 */
export function GET(request: NextRequest, context: Context) {
    return toApplyLink(request, context, isPrefetch(request) ? 'readApplyLink' : 'countApplyClick')
}

/** Next answers a HEAD by running GET where there is no handler for it, which would count it. */
export function HEAD(request: NextRequest, context: Context) {
    return toApplyLink(request, context, 'readApplyLink')
}

async function toApplyLink(
    request: NextRequest,
    { params }: Context,
    operation: 'readApplyLink' | 'countApplyClick',
) {
    const idInPath = (await params).id
    // Number() reads more spellings than this, such as 0x7 and 1e3.
    if (!/^\d+$/.test(idInPath)) return notFound()
    const id = Number(idInPath)
    try {
        const applyLink = await jobAdOperations[operation]({
            params: { countedId: id },
            session: await ServerSession.fromNextAuth(),
        })
        if (applyLink) return NextResponse.redirect(applyLink)
    } catch (error) {
        if (error instanceof ParseError) return notFound()
        // Who may not read the ad is told so by its page, which also sends one not signed in to the login.
        const isRefusal = error instanceof Smorekopp && ['UNAUTHENTICATED', 'UNAUTHORIZED'].includes(error.errorCode)
        if (!isRefusal) throw error
    }
    const pages = domainContextOf(request).hostSite().name === 'CAREERS' ? careerJobAdPages : omegaJobAdPages
    return NextResponse.redirect(redirectUrlFor(request, jobAdLinks(pages).jobAdOfId(id)))
}

function isPrefetch({ headers }: NextRequest) {
    return ['sec-purpose', 'purpose'].some(name => headers.get(name)?.toLowerCase().includes('prefetch'))
}

function notFound() {
    return new Response('Not found', { status: 404 })
}
