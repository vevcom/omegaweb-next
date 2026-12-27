/** Whether an address is that of the page a link leads to, however either of them spells its letters. */
export function isAtPage(address: string, href: string): boolean {
    return address.split('/').length === href.split('/').length && isAtOrUnderPage(address, href)
}

/** Whether an address is that of the page a link leads to or of one under it. */
export function isAtOrUnderPage(address: string, href: string): boolean {
    const addressParts = address.split('/').map(decoded)
    // Some links hold a name as it is stored, and one stored as «a%20b» is not to be decoded.
    return href.split('/').every((part, index) => [part, decoded(part)].includes(addressParts[index]))
}

function decoded(part: string) {
    try {
        return decodeURIComponent(part)
    } catch {
        return part
    }
}
