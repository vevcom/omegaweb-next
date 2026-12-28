import { appPushLimits } from './constants'

/** `Promise.allSettled`, a batch at a time, so no more than one batch is under way at once. */
export async function settledInBatches<Item, Result>(
    items: Item[],
    run: (item: Item) => Promise<Result>,
): Promise<PromiseSettledResult<Result>[]> {
    const settled: PromiseSettledResult<Result>[] = []
    for (let start = 0; start < items.length; start += appPushLimits.maxConcurrent) {
        settled.push(...await Promise.allSettled(items.slice(start, start + appPushLimits.maxConcurrent).map(run)))
    }
    return settled
}
