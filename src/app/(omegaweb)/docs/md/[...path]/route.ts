import { docsRoute, textResponse } from '@/app/(omegaweb)/docs/docsRoute'
import { apiHandler } from '@/api/apiHandler'
import { docsOperations } from '@/services/docs/operations'

/** A page of the docs as markdown, at the address `docsMarkdownHref` gives it. */
export const GET = apiHandler.apiKey({
    ...docsRoute,
    serviceOperation: docsOperations.readMarkdown,
    params: ({ path }: { path: string[] }) => ({ file: path }),
    respond: markdown => textResponse(markdown, 'text/markdown'),
})
