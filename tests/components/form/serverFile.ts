/**
 * A server file's side of what a client file exports: `reference` stands for such an export, which cannot be read there,
 * and `crossed` gives what the browser is handed, plain data with each reference the export it is of.
 */
export function serverFile() {
    const exportOf = new Map<unknown, unknown>()
    return { reference, crossed }

    function reference(exported: unknown): unknown {
        const held = new Proxy({}, {
            has: () => false,
            get: (_, key) => {
                throw new Error(`A server file read ${String(key)} off a reference to an export of a client file.`)
            },
        })
        exportOf.set(held, exported)
        return held
    }

    function crossed(value: unknown): unknown {
        if (exportOf.has(value)) return exportOf.get(value)
        if (Array.isArray(value)) return value.map(crossed)
        if (typeof value !== 'object' || value === null) return value
        return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, crossed(inner)]))
    }
}
