import { hasher } from './hasher'
import { encrypter } from './encrypter'
import { ServiceError } from '@/services/error'
import type { EncrypterConfig } from './encrypter'

/**
 * WARNING: If you pass a undefined salt or encryptionKey, the function will throw an error.
 * This is done so one can pass environment variables to the function and it will throw an error
 *
 * The hashAndEnctypter uses the hasher and encrypter to hash and encrypt data.
 * it generates three methods: one for hashing then encrypting data, one for comparing
 * this (hashed and encrypted) data with other data, and one that compares where there may be nothing to compare with.
 * @param salt - The number of rounds to use in the hashing.
 * @param encryptionKey - The key to use for encryption.
 * @param encrypterConfig - The configuration for the encryption.
 * @returns
 */
export function hashAndEncrypter(
    salt: string | undefined,
    encryptionKey: string | undefined,
    encrypterConfig: EncrypterConfig | undefined = undefined
) {
    function getFunctions() {
        if (!salt || !Number(salt)) {
            throw new ServiceError('SERVER ERROR', 'Serveren mangler konfigurasjon')
        }
        if (!encryptionKey) {
            throw new ServiceError('SERVER ERROR', 'Serveren mangler konfigurasjon')
        }
        const { hash, compare, compareToNoHash } = hasher(Number(salt))
        const { encrypt, decrypt } = encrypter(encryptionKey, encrypterConfig)
        return { hash, compare, compareToNoHash, encrypt, decrypt }
    }
    return {
        hashAndEncrypt: async (data: string) => {
            const { hash, encrypt } = getFunctions()
            const hashed = await hash(data)
            return encrypt(hashed)
        },
        decryptAndCompare: async (data: string, encryptedData: string) => {
            const { compare, decrypt } = getFunctions()
            const decrypted = decrypt(encryptedData)
            return compare(data, decrypted)
        },
        /**
         * As decryptAndCompare, where there may be nothing to compare with, as for a username no one has. The
         * comparison is then made all the same and the answer is no, so how long the answer takes does not tell
         * whether there was something.
         */
        decryptAndCompareOrNone: async (data: string, encryptedData: string | null | undefined) => {
            const { compare, compareToNoHash, decrypt } = getFunctions()
            if (typeof encryptedData !== 'string') return compareToNoHash(data)
            return compare(data, decrypt(encryptedData))
        },
    }
}
