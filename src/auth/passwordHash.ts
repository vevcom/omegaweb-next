import '@ow-server-only'
import { hashAndEncrypter } from '@/lib/crypto/hashAndEncrypter'
import { randomBytes } from 'node:crypto'

export const {
    hashAndEncrypt: hashAndEncryptPassword,
    decryptAndCompare: decryptAndComparePassword
} = hashAndEncrypter(process.env.PASSWORD_SALT_ROUNDS, process.env.PASSWORD_ENCRYPTION_KEY)

/** Made the first time it is needed. A making that failed is tried again at the next. */
let hashOfNobodysPassword: Promise<string> | undefined

/**
 * Whether the password is the one of the hash. A password is compared also when there is no hash, as for
 * a username no one has: against the hash of a password nobody has, and the answer is no. So how long
 * the answer takes does not tell whether there was a hash.
 */
export async function comparePasswordOrNone(password: string, passwordHash: string | null | undefined) {
    const nobodysHash = await readHashOfNobodysPassword()
    const matches = await decryptAndComparePassword(password, passwordHash ?? nobodysHash)
    return matches && typeof passwordHash === 'string'
}

function readHashOfNobodysPassword() {
    hashOfNobodysPassword ??= hashAndEncryptPassword(randomBytes(32).toString('base64')).catch((error: unknown) => {
        hashOfNobodysPassword = undefined
        throw error
    })
    return hashOfNobodysPassword
}
