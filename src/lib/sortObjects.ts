

export function sortObjectsByName<T extends {
    name: string
}>(list: T[]): T[] {
    return list.toSorted((a, b) => {
        if (a.name === b.name) return 0
        if (a.name < b.name) return -1
        return 1
    })
}

/** The items whose key is among `keys`, in the order of those. */
export function inOrderOf<Key, Item>(keys: Key[], items: Item[], keyOf: (item: Item) => Key) {
    return keys.flatMap(key => items.filter(item => keyOf(item) === key))
}
