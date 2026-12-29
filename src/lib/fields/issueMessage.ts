import { isWrittenInLanguages } from '@/lib/languages'
import type { LanguageText } from '@/lib/languages'
import type { ErrorMessage } from '@/lib/errors/oldForm'
import type { z } from 'zod'

/**
 * A text as the message of an issue, for a schema to give wherever zod takes a message. zod's messages are strings,
 * so a text in several languages is written as one, which `errorMessagesOf` reads back.
 */
export function issueMessage(text: LanguageText): string {
    return typeof text === 'string' ? text : JSON.stringify(text)
}

/** The issues a schema had with a value, as the messages they are shown by. */
export function errorMessagesOf({ issues }: z.ZodError): ErrorMessage[] {
    return issues.map(({ path, message }) => ({ path, message: textOfIssue(message) }))
}

/** The text `issueMessage` made the message from, and a message made without it as it is. */
export function textOfIssue(message: string): LanguageText {
    try {
        const written: unknown = JSON.parse(message)
        return isWrittenInLanguages(written) && typeof written.nb === 'string' ? written : message
    } catch {
        return message
    }
}
