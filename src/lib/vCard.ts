/**
 * A person as a vCard 3.0 (RFC 2426), the file a phone or a mail program takes a contact from.
 */
export function vCardOf({ firstname, lastname, email }: { firstname: string, lastname: string, email: string }) {
    return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${escaped(lastname)};${escaped(firstname)};;;`,
        `FN:${escaped(`${firstname} ${lastname}`)}`,
        `EMAIL;TYPE=INTERNET:${escaped(email)}`,
        'END:VCARD',
    ].map(line => `${folded(line)}\r\n`).join('')
}

function escaped(value: string) {
    return value.replace(/[\\,;]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n')
}

const maxLineBytes = 75

/** A longer line goes on after a line break and a space. It is cut between characters, which may be of several bytes. */
function folded(line: string) {
    const encoder = new TextEncoder()
    const lines = ['']
    for (const character of Array.from(line)) {
        const longer = lines[lines.length - 1] + character
        if (encoder.encode(longer).length > maxLineBytes) lines.push(` ${character}`)
        else lines[lines.length - 1] = longer
    }
    return lines.join('\r\n')
}
