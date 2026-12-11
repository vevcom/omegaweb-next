/**
 * The keys a caller in the browser sends its acts with. An act is the same while it is sent with the
 * same input, so a send whose answer was lost is sent again under the same key, and one with other
 * input, or after the act succeeded, is a new act under a new key.
 */
export function retryKeys() {
    let last: { key: string, input: string } | undefined
    return {
        keyFor(input: unknown) {
            const sent = canonicalJson(input)
            if (last?.input !== sent) last = { key: crypto.randomUUID(), input: sent }
            return last.key
        },
        succeeded() {
            last = undefined
        },
    }
}

export type RetryKeys = ReturnType<typeof retryKeys>

/**
 * The input as JSON with the keys of every object in order, so the same input is the same text. A
 * value that is no plain data, such as a file, throws, since two files would otherwise be one text.
 */
export function canonicalJson(input: unknown): string {
    return JSON.stringify(input, (_, value: unknown) => {
        if (typeof value !== 'object' || value === null || Array.isArray(value)) return value
        if (Reflect.getPrototypeOf(value) !== Object.prototype) {
            throw new Error('An act with a retry key is sent with plain data alone.')
        }
        return Object.fromEntries(Object.entries(value).sort(([one], [other]) => (one < other ? -1 : 1)))
    })
}
