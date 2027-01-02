import { Require } from './Require'
import { secretsMatch } from '@/lib/secretsMatch'

type Secrets = {
    /** What the caller gave. */
    provided: string | null,
    /** The secret itself. Undefined where the installation has none, and then no one is let in. */
    expected: string | undefined,
}

/** Authorized for whoever gives the secret. Needs `{ provided, expected }` supplied via `.data()`. */
export function requireSecret(opts: { errorMessage: string }) {
    return Require.custom<Secrets>(
        ({ provided, expected }) => provided !== null && expected !== undefined && secretsMatch(provided, expected),
        opts,
    )
}
