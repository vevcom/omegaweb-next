/** The value at a path of dot separated keys, where a number is a place in a list. */
export function readPath(values: unknown, path: string): unknown {
    return path.split('.').reduce<unknown>((held, key) => (isContainer(held) ? held[key] : undefined), values)
}

/**
 * The values with `value` at the path. Only the objects along the path are copied, so whatever
 * else they hold keeps its reference.
 */
export function withPath<Values extends Record<string, unknown>>(
    values: Values,
    path: string,
    value: unknown,
): Values {
    const [key, ...rest] = path.split('.')
    const held = values[key]
    return { ...values, [key]: rest.length === 0 ? value : withRest(held, rest, value) }
}

/**
 * Whether two values hold the same, dates as the instants they are, two that are no instant alike, and
 * a key left out as one set to nothing.
 */
export function samePathValue(one: unknown, other: unknown): boolean {
    if (one instanceof Date && other instanceof Date) return Object.is(one.getTime(), other.getTime())
    if (Array.isArray(one) && Array.isArray(other)) {
        return one.length === other.length && one.every((item, index) => samePathValue(item, other[index]))
    }
    if (isPlainObject(one) && isPlainObject(other)) {
        const keys = new Set([...Object.keys(one), ...Object.keys(other)])
        return Array.from(keys).every(key => samePathValue(one[key], other[key]))
    }
    return Object.is(one, other)
}

/** The values with what is at the path taken away: out of the list it is in, or set to nothing. */
export function withoutPath<Values extends Record<string, unknown>>(values: Values, path: string): Values {
    const keys = path.split('.')
    const last = keys.pop()
    const listPath = keys.join('.')
    const list = readPath(values, listPath)
    if (listPath === '' || !Array.isArray(list)) return withPath(values, path, undefined)
    return withPath(values, listPath, list.filter((_, index) => String(index) !== last))
}

/**
 * The values without a file that was sent from the path: out of the list it was sent in, wherever it stands there
 * now, and otherwise out of its place if that still holds it.
 */
export function withoutFileSent<Values extends Record<string, unknown>>(
    values: Values,
    path: string,
    file: unknown,
): Values {
    const listPath = path.split('.').slice(0, -1).join('.')
    const list = listPath === '' ? undefined : readPath(values, listPath)
    if (Array.isArray(list)) {
        const at = list.indexOf(file)
        return at < 0 ? values : withPath(values, listPath, list.filter((_, index) => index !== at))
    }
    return readPath(values, path) === file ? withPath(values, path, undefined) : values
}

/** The paths at which the values hold a file. */
export function pathsOfFiles(values: unknown, path?: string): string[] {
    if (values instanceof File) return path === undefined ? [] : [path]
    if (!isContainer(values) || values instanceof Date) return []
    return Object.entries(values).flatMap(([key, held]) => pathsOfFiles(held, path === undefined ? key : `${path}.${key}`))
}

/** What is held for each path that has any. */
export type ByPath<Value> = ReadonlyMap<string, Value>

export function withEntry<Value>(map: ByPath<Value>, path: string, value: Value): ByPath<Value> {
    return new Map(map).set(path, value)
}

export function without<Value>(map: ByPath<Value>, isGone: (path: string) => boolean): ByPath<Value> {
    return new Map(Array.from(map).filter(([path]) => !isGone(path)))
}

/**
 * What is held by path once the rows of the list stand in the order of `order`, their old places. What is below a row
 * moves with it, and goes with a row left out.
 */
export function movedWithRows<Value>(map: ByPath<Value>, listPath: string, order: number[]): ByPath<Value> {
    const moved = Array.from(map).flatMap(([path, value]): [string, Value][] => {
        if (!isBelow(path, listPath)) return []
        const [position, ...rest] = path.slice(listPath.length + 1).split('.')
        const to = order.indexOf(Number(position))
        return to < 0 ? [] : [[[listPath, to, ...rest].join('.'), value]]
    })
    return new Map(Array.from(without(map, path => isBelow(path, listPath))).concat(moved))
}

export function isAtOrBelow(path: string, above: string) {
    return path === above || isBelow(path, above)
}

export function isBelow(path: string, above: string) {
    return path.startsWith(`${above}.`)
}

export function topKeyOf(path: string) {
    return path.split('.')[0]
}

/** Whether the values hold what a value at the path would be put in. */
export function hasParentOf(values: Record<string, unknown>, path: string) {
    const parent = path.split('.').slice(0, -1).join('.')
    return parent === '' || isContainer(readPath(values, parent))
}

/** The list at the path, and an empty one where there is none. */
export function listAt(values: Record<string, unknown>, path: string): unknown[] {
    const rows = readPath(values, path)
    return Array.isArray(rows) ? rows : []
}

function withRest(held: unknown, rest: string[], value: unknown): unknown {
    const [key, ...further] = rest
    const inner = isContainer(held) ? held[key] : undefined
    const next = further.length === 0 ? value : withRest(inner, further, value)
    if (Array.isArray(held)) return held.map((item: unknown, index) => (String(index) === key ? next : item))
    return { ...(isPlainObject(held) ? held : {}), [key]: next }
}

function isContainer(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return isContainer(value) && !Array.isArray(value) && !(value instanceof Date) && !(value instanceof File)
}
