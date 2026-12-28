import '@ow-server-only'
import { admissionContract } from './contract'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { omegaMembershipGroupOperations } from '@/services/groups/omegaMembershipGroups/operations'
import { userBasicFields } from '@/services/users/constants'
import { invalidateOneUserSessionData } from '@/services/auth/invalidateSession'
import { Admission } from '@/prisma-generated-pn-types'
import type { ExpandedAdmissionTrail } from './types'

export const admissionOperations = {
    readTrial: defineOperation(admissionContract.readTrial, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params: { userId } }) => await prisma8Of(prisma).orm.public.AdmissionTrial
            .where({ userId })
            .all()
    }),

    /**
     * Whether the user has sat every admission trial there is, which is what earns them their place
     * as a sysken. A user holds at most one trial per admission, so counting them is enough.
     */
    userCompletedTrials: defineOperation(admissionContract.userCompletedTrials, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params: { userId } }): Promise<boolean> => {
            const { trials } = await prisma8Of(prisma).orm.public.AdmissionTrial
                .where({ userId })
                .aggregate(aggregate => ({ trials: aggregate.count() }))
            return trials >= Object.keys(Admission).length
        }
    }),
    /**
     * Registers that the user has sat the given trial, and makes them a sysken once that was the
     * last one they had left.
     *
     * Only a soelle sits trials: den gemene hob has not been let in to start their admission, and a
     * sysken has already finished it. Anyone else is therefore turned away rather than quietly
     * given a trial that would never add up to anything.
     */
    createTrial: defineOperation(admissionContract.createTrial, {
        read: false,
        authorizerData: ({ params }) => ({ callerId: params.registeredById }),
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }): Promise<ExpandedAdmissionTrail> => {
            // The last trial makes the user a sysken, so registering one's own would be self-promotion.
            if (data.userId === params.registeredById) {
                throw new ServiceError(
                    'BAD PARAMETERS',
                    'Du kan ikke registrere en opptaksprøve for deg selv.'
                )
            }

            // Read before the transaction is opened: a user whose omega memberships are in a broken
            // state is put right first, and that writes.
            const omegaMembership = await omegaMembershipGroupOperations.readUserLevel.internalCall({
                params: {
                    userId: data.userId
                },
            })

            if (omegaMembership.level !== 'SOELLE') {
                throw new ServiceError(
                    'BAD PARAMETERS',
                    'Opptaksprøver kan kun registreres for en soelle.'
                )
            }

            // The trial and the promotion it earns are written together. Were the promotion to fail
            // on its own, the user would be left holding every trial as a soelle - and unable to be
            // put right by sitting the last one again, since they already hold it.
            return prisma.$transaction(async tx => {
                const { orm } = prisma8Of(tx)
                const trial = await orm.public.AdmissionTrial.create({
                    userId: data.userId,
                    registeredById: params.registeredById,
                    admission: params.admission,
                })
                const user = await orm.public.User
                    .whereUnique({ id: data.userId })
                    .select(...userBasicFields)
                    .firstOrThrow()

                // Counted on the same client, so that the trial just written is counted with them.
                const completedTrials = await admissionOperations.userCompletedTrials.internalCall({
                    params: {
                        userId: data.userId
                    },
                    prisma: tx,
                })

                if (completedTrials) {
                    await omegaMembershipGroupOperations.internal.writeUserLevel.internalCall({
                        params: {
                            userId: data.userId,
                            omegaMembershipLevel: 'SYSKEN',
                            onlyUpgrade: true,
                        },
                        prisma: tx,
                    })
                    await invalidateOneUserSessionData(tx, data.userId)
                }

                return { ...trial, user }
            })
        }
    }),
} as const
