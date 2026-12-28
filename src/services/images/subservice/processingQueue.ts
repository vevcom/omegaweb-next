import '@ow-server-only'
import { imageOperations } from './operations'
import { imageProcessing } from './constants'
import { prisma } from '@/prisma-pn-client-instance'
import logger from '@/lib/logger'
import type { Prisma } from '@/prisma-generated-pn-types'

/**
 * Claims one unprocessed image, atomically, so concurrent workers never pick the same row.
 * Images whose claim went stale (the process died mid-processing) become claimable again, and
 * images that exhausted their retries are left alone until an admin resets them.
 */
async function claimNextImage(): Promise<number | null> {
    const staleClaimCutoff = new Date(Date.now() - imageProcessing.staleClaimMinutes * 60 * 1000)
    const claimable = {
        // Svgs are never claimed: they serve every resolution from the uploaded file, so there are
        // no variants to produce and they would otherwise sit here as permanently unprocessed work.
        type: 'RASTER',
        AND: [
            {
                // The jpeg is the one variant asked for by name, since the others may be left out on
                // purpose. See createRasterVariants.
                OR: [
                    { processedFiles: { is: null }, processingAttempts: { lt: imageProcessing.maxAttempts } },
                    {
                        processedFiles: { is: { fsLocationJpeg: null } },
                        processingAttempts: { lt: imageProcessing.maxAttemptsForJpeg },
                    },
                ],
            },
            {
                OR: [
                    { processingStartedAt: null },
                    { processingStartedAt: { lt: staleClaimCutoff } },
                ],
            },
        ],
    } satisfies Prisma.ImageWhereInput

    const candidate = await prisma.image.findFirst({
        where: claimable,
        // Descending puts the images with no processed files first, so an image that shows only its
        // placeholder never waits for the jpegs of others.
        orderBy: [{ processedFiles: { id: 'desc' } }, { createdAt: 'asc' }],
        select: { id: true },
    })
    if (!candidate) return null

    // Taking the claim re-checks the same conditions, which is what makes it atomic: postgres
    // makes a concurrent update of this row wait, then re-evaluates the where against the
    // committed result, so a worker that lost the race updates nothing and gets count 0.
    // The attempt is counted here rather than on failure, since an image that kills the process,
    // for example by running it out of memory, never gets to record a failure.
    const { count } = await prisma.image.updateMany({
        where: { id: candidate.id, ...claimable },
        data: { processingStartedAt: new Date(), processingAttempts: { increment: 1 } },
    })
    return count === 1 ? candidate.id : null
}

/**
 * Claims one image that lacks its resized variants, or only its jpeg, and produces what it lacks. Run
 * by the image worker (src/workers/definitions.ts).
 *
 * @returns whether an image was claimed and processed - if so there may be more waiting, so the
 * caller should come straight back rather than waiting.
 */
export async function processNextImage(): Promise<boolean> {
    const imageId = await claimNextImage()
    if (imageId === null) return false

    // processImageVariants records its own failures on the image (attempts/error), so it only
    // throws on something unexpected - the caller logs it and the stale-claim clause eventually
    // makes the image claimable again.
    logger.info(`Image processing worker claimed image ${imageId}`)
    const result = await imageOperations.processImageVariants.internalCall({ params: { imageId } })
    if (!result.success) logger.error(`Image processing worker failed to process image ${imageId}: ${result.error}`)
    else logger.info(`Image processing worker finished processing image ${imageId}`)
    return true
}
