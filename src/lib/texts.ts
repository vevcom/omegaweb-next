export function truncate(text: string, maxLength: number) {
    return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text
}

/** The texts there are, with a space between them. */
export function joinedTexts(...parts: (string | null)[]) {
    return parts.filter(Boolean).join(' ')
}
