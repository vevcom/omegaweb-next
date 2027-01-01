/**
 * The keys a caller in the browser sends its acts with. An act is the same while it is sent with the
 * same input, so a send whose answer was lost is sent again under the same key, and one with other
 * input, or after the act succeeded, is a new act under a new key.
 */
export function retryKeys() {
    let last: { key: string, input: string } | undefined
    const idOfFile = new WeakMap<File, string>()
    // A file is the same only as itself, since another may have its name and size.
    const asItself = (file: File) => {
        const id = idOfFile.get(file) ?? crypto.randomUUID()
        idOfFile.set(file, id)
        return id
    }
    return {
        keyFor(input: unknown) {
            const sent = canonicalJson(input, asItself)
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
 * The input as JSON with the keys of every object in order, so the same input is the same text. A file is
 * what `fileAs` gives for it, since every file is the same text as JSON, and another value that is no plain
 * data throws.
 */
export function canonicalJson(input: unknown, fileAs: (file: File) => string | object): string {
    return JSON.stringify(input, (_, value: unknown) => {
        if (value instanceof File) return fileAs(value)
        if (typeof value !== 'object' || value === null || Array.isArray(value)) return value
        if (Reflect.getPrototypeOf(value) !== Object.prototype) {
            throw new Error('An act with a retry key is sent with plain data and files alone.')
        }
        return Object.fromEntries(Object.entries(value).sort(([one], [other]) => (one < other ? -1 : 1)))
    })
}
