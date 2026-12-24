import '@ow-server-only'
import { docsRevalidateSeconds, docsServerUrl, docsTimeoutMs } from './constants'
import { docsListingSchema } from './schemas'
import logger from '@/lib/logger'
import { ZodError } from 'zod'
import type { DocsPath } from './types'

/** What a folder holds. Throws where the docs server fails or answers with something else than a listing. */
export async function readDocsFolder(path: DocsPath, deadline: AbortSignal) {
    const response = await request(folderAddress(path), deadline)
    return docsListingSchema.parse(await response.json())
}

/** The markdown of a page. Throws where the docs server fails. */
export async function readDocsPage(path: DocsPath, deadline?: AbortSignal): Promise<string> {
    const response = await request(pageAddress(path), deadline)
    return response.text()
}

export function folderAddress(path: DocsPath) {
    return `/${path.join('/')}/`
}

export function pageAddress(path: DocsPath) {
    return `/${path.join('/')}.md`
}

/** Logs the fault on one line, whatever the docs server put in it. */
export function logDocsFault(address: string, fault: unknown) {
    logger.error(`The docs fail at ${address}: ${describe(fault).replace(/\s+/g, ' ')}`)
}

/** The message of an error with that of its cause, since fetch says only in the cause why it failed. */
function describe(fault: unknown): string {
    if (fault instanceof ZodError) {
        const [{ path, message }] = fault.issues
        return `it is no listing. Faults: ${fault.issues.length}, the first at "${path.join('.')}": ${message}`
    }
    if (!(fault instanceof Error)) return String(fault)
    // A refused connection to a host with several addresses has a code and no message.
    const message = fault.message || ('code' in fault ? String(fault.code) : fault.name)
    return fault.cause ? `${message}, ${describe(fault.cause)}` : message
}

async function request(address: string, deadline?: AbortSignal): Promise<Response> {
    const timeout = AbortSignal.timeout(docsTimeoutMs)
    const response = await fetch(`${docsServerUrl()}${address}`, {
        // Next keeps every answer with status 200, whatever its body, so a wrong body is shown until the server is
        // asked again after docsRevalidateSeconds. Any other answer is not kept.
        next: { revalidate: docsRevalidateSeconds },
        // The docs server has no reason to send the app to another address.
        redirect: 'error',
        signal: deadline ? AbortSignal.any([timeout, deadline]) : timeout,
    })
    if (!response.ok) throw new Error(`it answered ${response.status}`)
    return response
}
