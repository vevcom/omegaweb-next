import { Smorekopp } from '@/services/error'

/**
 * Upserts what more than one row or a service operation makes. A row that stands alone and is left as it
 * is once it exists is made with `createAndCount` and `onConflict: 'skip'` instead.
 *
 * checkExistence's resolved value is only ever used for its truthiness, so it can be the read
 * call itself (e.g. `() => someOperations.read({ params })`) rather than a boolean: a thrown
 * NOT FOUND Smorekopp error, or any falsy resolved value (null, undefined, etc.), is treated as
 * "does not exist" and runs create; anything else runs update.
 */
export async function upsert<ReturnCreate, ReturnUpdate>(
    config: {
        checkExistence: () => Promise<unknown>,
        create: () => ReturnCreate,
        update: () => ReturnUpdate,
    }
): Promise<Awaited<ReturnCreate> | Awaited<ReturnUpdate>> {
    const exists = await config.checkExistence().catch((error: unknown) => {
        if (error instanceof Smorekopp && error.errorCode === 'NOT FOUND') return false
        throw error
    })

    if (exists) {
        return await config.update()
    }
    return await config.create()
}
