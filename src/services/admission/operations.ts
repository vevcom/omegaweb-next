import '@ow-server-only'
import { admissionContract } from './contract'
import { userBasicSelection } from '@/services/users/constants'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { omegaMembershipGroupOperations } from '@/services/groups/omegaMembershipGroups/operations'
import { invalidateOneUserSessionData } from '@/services/auth/invalidateSession'
import { Admission } from '@/prisma-generated-pn-types'
import type { ExpandedAdmissionTrail } from './types'

export const admissionOperations = {
    readTrial: defineOperation(admissionContract.readTrial, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params: { userId } }) => await prisma.admissionTrial.findMany({
            where: {
                userId,
            }
        })
    }),

    /**
     * Whether the user has sat every admission trial there is, which is what earns them their place
     * as a sysken. A user holds at most one trial per admission, so counting them is enough.
     */
    userCompletedTrials: defineOperation(admissionContract.userCompletedTrials, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params: { userId } }): Promise<boolean> => {
            const trials = await prisma.admissionTrial.count({
                where: {
                    userId,
                }
            })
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

            // A user whose omega memberships are in a broken state is put right by this read. It is made before the
            // transaction is opened, so they stay right when the trial is turned away.
            await omegaMembershipGroupOperations.readUserLevel.internalCall({
                params: {
                    userId: data.userId
                },
            })

            // The trial and the promotion it earns are written together. Were the promotion to fail
            // on its own, the user would be left holding every trial as a soelle - and unable to be
            // put right by sitting the last one again, since they already hold it.
            return prisma.$transaction(async tx => {
                await omegaMembershipGroupOperations.internal.lockUserLevel.internalCall({
                    params: { userId: data.userId },
                    prisma: tx,
                })
                const omegaMembership = await omegaMembershipGroupOperations.readUserLevel.internalCall({
                    params: { userId: data.userId },
                    prisma: tx,
                })
                if (omegaMembership.level !== 'SOELLE') {
                    throw new ServiceError(
                        'BAD PARAMETERS',
                        'Opptaksprøver kan kun registreres for en soelle.'
                    )
                }

                const trial = await tx.admissionTrial.create({
                    data: {
                        user: {
                            connect: {
                                id: data.userId,
                            },
                        },
                        registeredBy: {
                            connect: {
                                id: params.registeredById,
                            },
                        },
                        admission: params.admission,
                    },
                    include: {
                        user: {
                            select: userBasicSelection,
                        }
                    }
                })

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

                return trial
            })
        }
    }),
} as const
