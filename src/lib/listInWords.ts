/** The items as a sentence lists them: "A", "A og B", "A, B og C". */
export function listInWords(items: string[]) {
    return new Intl.ListFormat('nb').format(items)
}
