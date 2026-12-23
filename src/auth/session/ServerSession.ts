import { Session, type AnySession, type UserGuaranteeOption } from './Session'
import { authOptions } from '@/auth/nextAuth/authOptions'
import { apiKeyOperations } from '@/services/apiKeys/operations'
import { apiKeyDecryptAndCompare } from '@/services/apiKeys/hashEncryptKey'
import { decodeApiKey } from '@/services/apiKeys/apiKeyEncoder'
import { ServiceError } from '@/services/error'
import { permissionOperations } from '@/services/permissions/operations'
import { getServerSession as getSessionNextAuth } from 'next-auth'
import type { Session as NextAuthSession } from 'next-auth'

export class ServerSession<UserGuarantee extends UserGuaranteeOption> extends Session<UserGuarantee> {
    public static async fromNextAuth(): Promise<AnySession> {
        return ServerSession.fromNextAuthSession(await ServerSession.nextAuthSession())
    }

    /** NextAuth's own session, null for a visitor. */
    public static nextAuthSession(): Promise<NextAuthSession | null> {
        return getSessionNextAuth(authOptions)
    }

    /** The session NextAuth's own stands for. A visitor has none there, and gets the default permissions. */
    public static async fromNextAuthSession(session: NextAuthSession | null): Promise<AnySession> {
        if (!session) {
            const defaultPermissions = await permissionOperations.readDefaultPermissions({ bypassAuth: true })
            return ServerSession.fromDefaultPermissions(defaultPermissions)
        }

        return Session.fromToken(session)
    }

    /**
     * This function generates a Session from an api-key. If the key is bad
     * an error will be thrown.
     * @param key - The key provided by client in the `id=keyId&key=key` format
     * If the key is null, the session will be cratedwith only default permissios
     */
    public static async fromApiKey(keyAndIdEncoded: string | null): Promise<Session<'NO_USER'>> {
        const defaultPermissions = await permissionOperations.readDefaultPermissions({
            bypassAuth: true,
        })
        if (!keyAndIdEncoded) return new Session<'NO_USER'>({ user: null, permissions: defaultPermissions, memberships: [] })
        const { id, key } = decodeApiKey(keyAndIdEncoded)

        const INVALID_API_KEY_MESSAGE = 'API-nøkkelen er ugyldig'

        let apiKeyFetch

        try {
            apiKeyFetch = await apiKeyOperations.readWithHash({
                bypassAuth: true,
                params: { id }
            })
        } catch (e) {
            if (e instanceof ServiceError && e.errorCode === 'NOT FOUND') {
                throw new ServiceError('INVALID API KEY', INVALID_API_KEY_MESSAGE)
            }
            throw e
        }

        const { keyHashEncrypted, active, permissions } = apiKeyFetch

        const success = await apiKeyDecryptAndCompare(key, keyHashEncrypted)
        if (!success) throw new ServiceError('INVALID API KEY', INVALID_API_KEY_MESSAGE)

        if (!active) throw new ServiceError('INVALID API KEY', 'API-nøkkelen er utløpt eller deaktivert')

        return new Session<'NO_USER'>({
            user: null,
            permissions: [...defaultPermissions, ...permissions].filter(
                (permission, i, ps) => ps.indexOf(permission) === i
            ),
            memberships: [],
            apiKeyId: id,
        })
    }
}
