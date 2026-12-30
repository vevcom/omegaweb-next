/** To one address alone, since a mail to several counts as sent when one of them is accepted. */
export type OutgoingMail = {
    from: string,
    to: string,
    subject: string,
    html: string,
    unsubscribe?: { url: string, comment: string },
}

/**
 * What became of a mail the mail server was asked to take. `REFUSED` is for good, such as for an address that does not
 * exist. `NOT_NOW` is one the server answered that it may take later. `UNREACHED` is one the server does not have, since
 * it could not be reached or was lost before the first byte of the mail was sent. `LOST` is one it may have.
 */
export type Handover =
    | { outcome: 'TAKEN' }
    | { outcome: 'REFUSED' | 'NOT_NOW' | 'UNREACHED' | 'LOST', error: unknown }
