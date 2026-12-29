import '@ow-server-only'
import { imageOperations } from './operations'
import { imageProcessing } from './constants'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma } from '@/prisma-pn-client-instance'
import logger from '@/lib/logger'
import { or } from '@prisma/orm-postgres/orm-client'

/**
 * Claims one unprocessed image, atomically, so concurrent workers never pick the same row.
 * Images whose claim went stale (the process died mid-processing) become claimable again, and
 * images that exhausted their retries are left alone until an admin resets them.
 */
async function claimNextImage(): Promise<number | null> {
    const staleClaimCutoff = new Date(Date.now() - imageProcessing.staleClaimMinutes * 60 * 1000)
    const claimable = prisma8Of(prisma).orm.public.Image
        // Svgs are never claimed: they serve every resolution from the uploaded file, so there are
        // no variants to produce and they would otherwise sit here as permanently unprocessed work.
        .where({ type: 'RASTER' })
        .where(({ processedFiles }) => processedFiles.none())
        .where(({ processingAttempts }) => processingAttempts.lt(imageProcessing.maxAttempts))
        .where(({ processingStartedAt }) => or(
            processingStartedAt.isNull(),
            processingStartedAt.lt(staleClaimCutoff),
        ))

    const candidate = await claimable.orderBy(({ createdAt }) => createdAt.asc()).select('id').first()
    if (!candidate) return null

    // Taking the claim re-checks the same conditions, which is what makes it atomic: postgres
    // makes a concurrent update of this row wait, then re-evaluates the where against the
    // committed result, so a worker that lost the race updates nothing and gets count 0.
    // The attempt is counted here rather than on failure, since an image that kills the process,
    // for example by running it out of memory, never gets to record a failure.
    const count = await claimable.where({ id: candidate.id }).updateAndCount(({ processingAttempts }, { fns }) => ({
        processingStartedAt: new Date(),
        processingAttempts: fns.raw`${processingAttempts} + 1`.returns('pg/int4@1'),
    }))
    return count === 1 ? candidate.id : null
}

/**
 * Claims one image whose resized variants have not been produced yet and produces them. Run by the
 * image worker (src/workers/definitions.ts).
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
