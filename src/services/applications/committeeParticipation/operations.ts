import '@ow-server-only'
import { committeeParticipationContract } from './contract'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { cmsLinkOperations } from '@/cms/links/operations'
import { defineOperation } from '@/services/serviceOperation'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

export const committeeParticipationOperations = {
    /** A committee's participation in a period. That of another committee is NOT FOUND, whoever asks. */
    read: defineOperation(committeeParticipationContract.read, {
        read: true,
        authorizerData: async ({ prisma, params }) => ({
            groupId: (await readParticipationOwner(prisma, params.participationId, params.committeeId)).groupId
        }),
        operation: async ({ prisma, params }) => {
            const defaultProfileImage = await standardImageCollectionOperations.readStandardImage.internalCall({
                params: { standardImage: 'DEFAULT_PROFILE_IMAGE' },
            })
            const participation = await prisma.committeeParticipationInApplicationPeriod.findUniqueOrThrow({
                where: {
                    id: params.participationId,
                    committeeId: params.committeeId,
                },
                select: {
                    committee: { select: { name: true } },
                    applicationPeriod: { select: { name: true } },
                    applications: {
                        select: {
                            priority: true,
                            text: true,
                            user: {
                                select: {
                                    firstname: true,
                                    lastname: true,
                                    image: { include: expandedImageIncluder },
                                    email: true,
                                    username: true,
                                }
                            }
                        }
                    }
                }
            })
            return {
                committeeName: participation.committee.name,
                periodName: participation.applicationPeriod.name,
                applications: participation.applications.map(application => ({
                    ...application,
                    user: {
                        ...application.user,
                        image: application.user.image ?? defaultProfileImage,
                    }
                })),
            }
        }
    }),
    readAll: defineOperation(committeeParticipationContract.readAll, {
        read: true,
        authorizerData: async ({ prisma, params }) => ({
            groupId: await prisma.committee.findUniqueOrThrow({
                where: {
                    id: params.committeeId
                },
                select: {
                    groupId: true
                }
            }).then((committee) => committee.groupId)
        }),
        operation: async ({ prisma, params }) => (
            await prisma.committeeParticipationInApplicationPeriod.findMany({
                where: {
                    committeeId: params.committeeId
                },
                select: {
                    _count: {
                        select: {
                            applications: true,
                        }
                    },
                    id: true,
                    applicationPeriod: {
                        select: {
                            name: true,
                            startDate: true,
                            endPriorityDate: true,
                            endDate: true,
                        }
                    }
                }
            }).then((participationRows) => participationRows.map((participation) => (
                {
                    participationId: participation.id,
                    applicationCount: participation._count.applications,
                    name: participation.applicationPeriod.name,
                    startDate: participation.applicationPeriod.startDate,
                    endDate: participation.applicationPeriod.endDate,
                    endPriorityDate: participation.applicationPeriod.endPriorityDate,
                    isOpen: (Date.now() > participation.applicationPeriod.startDate.getTime())
                            &&
                            (Date.now() < participation.applicationPeriod.endPriorityDate.getTime())
                })
            )
            )
        )
    }),

    updateParagraphContent: cmsParagraphOperations.updateContent.implement(
        committeeParticipationContract.updateParagraphContent,
        {
            authorizerData: async ({ prisma, implementationParams }) => ({
                groupId: (await readParticipationOwner(prisma, implementationParams.participationId)).groupId
            }),
            ownershipCheck: async ({ prisma, implementationParams, params }) =>
                (await readParticipationOwner(prisma, implementationParams.participationId)).paragraphId
                    === params.paragraphId,
        },
    ),

    updateVideoLink: cmsLinkOperations.update.implement(
        committeeParticipationContract.updateVideoLink,
        {
            authorizerData: async ({ prisma, implementationParams }) => ({
                groupId: (await readParticipationOwner(prisma, implementationParams.participationId)).groupId
            }),
            ownershipCheck: async ({ prisma, implementationParams, params }) =>
                (await readParticipationOwner(prisma, implementationParams.participationId)).videoLinkId
                    === params.linkId,
        },
    ),
} as const

async function readParticipationOwner(
    prisma: PrismaPossibleTransaction<false>,
    participationId: number,
    committeeId?: number,
) {
    const participation = await prisma.committeeParticipationInApplicationPeriod.findUniqueOrThrow({
        where: { id: participationId, committeeId },
        select: {
            paragraphId: true,
            videoLinkId: true,
            committee: { select: { groupId: true } },
        },
    })
    return { ...participation, groupId: participation.committee.groupId }
}
