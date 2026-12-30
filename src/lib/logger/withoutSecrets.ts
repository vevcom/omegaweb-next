const maxLength = 5000

// Of letters in every alphabet, which a pattern written with slashes may not ask for here.
const letter = '\\p{L}\\p{M}\\p{N}'
const mailName = new RegExp(`(?<![${letter}_.+-])[${letter}_.+-]+@(?=[${letter}-]+\\.[${letter}])`, 'gu')

/**
 * The text of an error as the log may hold it: without the query Prisma and the arguments Redis repeat in it, without
 * tokens, passwords, the values of a row and the name part of mail addresses, and cut when it is very long.
 */
export function describeText(text: string) {
    const held = withoutSecrets(withoutQuery(text))
    return held.length <= maxLength ? held : `${held.slice(0, maxLength)}… (cut, it was ${text.length} characters)`
}

/** Each pattern starts at the start of a word or at fixed letters, so a long text takes time by its length alone. */
export function withoutSecrets(text: string) {
    return text
        // Redis repeats the arguments of a command it does not know, to the end of its answer.
        .replace(/( with args beginning with:)[\s\S]*/, '$1 ***')
        .replace(/(\w:\/\/)[^\s/]*@/g, '$1***@')
        .replace(/\w:\/\/[^\s'"`<>]+/g, withoutUrlQuery)
        .replace(/\b(Bearer|Basic) +(?:[\w.~+/=-]{16,}|[a-z.~+/=_-]*\d[\w.~+/=-]*)/gi, '$1 ***')
        .replace(/(?<![\w-])eyJ[\w-]+\.[\w-]+(?:\.[\w-]*)*/g, '***')
        .replace(/_secret_\w+/g, '_secret_***')
        .replace(/\b(sk|rk|whsec)_\w+/g, '$1_***')
        .replace(/((?:password|token|secret|api_?key)=)[^\s"&,;]+/gi, '$1***')
        .replace(/((?:password|token|secret|api_?key)"\s?:\s?")(?:[^"\\]|\\.)*/gi, '$1***')
        .replace(/(Failing row contains |\)=)\((?:[\s\S]*\)|[\s\S]*)/g, '$1(***)')
        .replace(mailName, '***@')
}

function withoutUrlQuery(url: string) {
    const end = url.search(/[?#]/)
    return end === -1 ? url : `${url.slice(0, end)}?***`
}

/** Prisma's first line and last paragraph. What stands between them is the query, with every value it was given. */
function withoutQuery(text: string) {
    const start = text.search(/Invalid `[^`\n]*` invocation/)
    const said = text.slice(start).trim()
    if (start === -1 || !said.includes('\n')) return text
    const before = text.slice(0, start).trimStart()
    const first = said.slice(0, said.indexOf('\n')).replace(/ in$/, ':')
    const last = said.slice(said.lastIndexOf('\n\n') + 1).trim()
    return /^\{/m.test(last) || !said.includes('\n\n') ? `${before}${first}` : `${before}${first} ${last}`
}
