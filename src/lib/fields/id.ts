/** The largest id a row can have: the database holds the ids as an `integer`, and refuses a query with a larger one. */
export const maxId = 2 ** 31 - 1

/** The id written in a text from outside, such as an address: a whole number from 1, in one way only. Null for no id. */
export function idFromText(text: string): number | null {
    const id = /^[1-9]\d*$/.test(text) ? Number(text) : null
    return id !== null && id <= maxId ? id : null
}
