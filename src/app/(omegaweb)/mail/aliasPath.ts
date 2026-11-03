/** Inboxes are routed by the alias's full address, e.g. `/mail/hs@omega.ntnu.no`. */
export function aliasHref(address: string, mailId?: number) {
    const aliasPath = `/mail/${encodeURIComponent(address)}`
    return mailId === undefined ? aliasPath : `${aliasPath}/${mailId}`
}

export function aliasLocalPart(address: string) {
    return address.split('@')[0]
}
