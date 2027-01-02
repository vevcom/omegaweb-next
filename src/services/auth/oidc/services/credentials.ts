import '@ow-server-only'
import { oidcLib } from '@/services/auth/oidc/lib'
import { ServiceError, Smorekopp } from '@/services/error'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import type { SentOidcCredentials } from '@/services/auth/oidc/implementSpecialService'

/**
 * Refuses a token request of a dynamic service that does not prove who it is. A service with a secret
 * gives it in the Basic header or in the form, and not in both, see RFC 6749 section 2.3. A public one
 * gives none: one that does is set up as what it is not. An empty secret is none, as section 2.3.1 has it.
 */
export function assertOidcCredentials(
    { secretHash }: { secretHash: string | null },
    { clientId, clientSecret, authorization }: SentOidcCredentials,
): void {
    const header = authorization ? oidcLib.basicCredentialsOf(authorization) : null
    if (authorization && !header) throw refusal()
    if (header && clientSecret) {
        throw new ServiceError('BAD DATA', 'The client authenticates by the header or by the form, not by both')
    }
    if (header && header.clientId !== clientId) {
        throw new ServiceError('BAD DATA', 'The client_id of the header is not that of the form')
    }
    const secret = header?.clientSecret || clientSecret || null
    if (secretHash === null ? secret !== null : secret === null || !isSecretOf(secretHash, secret)) throw refusal()
}

/** Of 256 random bits, so its plain hash cannot be searched for. */
export const newOidcClientSecret = () => randomBytes(32).toString('base64url')

export const oidcClientSecretHashOf = (secret: string) => digestOf(secret).toString('base64url')

function isSecretOf(secretHash: string, secret: string): boolean {
    const stored = Buffer.from(secretHash, 'base64url')
    const sent = digestOf(secret)
    return stored.length === sent.length && timingSafeEqual(stored, sent)
}

function digestOf(secret: string): Buffer {
    return createHash('sha256').update(secret).digest()
}

function refusal() {
    return new Smorekopp('UNAUTHENTICATED', 'The client did not prove who it is')
}
