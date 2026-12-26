import '@ow-server-only'
import { omegaIdContract } from './contract'
import { JWT_PUBLIC_KEY, OmegaIdExpiryTime } from './constants'
import { defineOperation } from '@/services/serviceOperation'
import { generateJWT } from '@/jwt/jwt'
import { readPemEnvBase64 } from '@/jwt/readPemEnvBase64'
import { ServiceError } from '@/services/error'

export const omegaIdOperations = {
    generate: defineOperation(omegaIdContract.generate, {
        // Every call makes a new token.
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: ({ params }) =>
            generateJWT('omegaid', { sub: params.userId }, OmegaIdExpiryTime),
    }),
    readPublicKey: defineOperation(omegaIdContract.readPublicKey, {
        read: true,
        operation: () => {
            if (!JWT_PUBLIC_KEY) {
                throw new ServiceError('INVALID CONFIGURATION', 'The JWT_PUBLIC_KEY must be set')
            }
            return readPemEnvBase64(JWT_PUBLIC_KEY)
        },
    }),
} as const
