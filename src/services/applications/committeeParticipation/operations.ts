import '@ow-server-only'
import { committeeParticipationContract } from './contract'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import { cmsLinkOperations } from '@/cms/links/operations'
import { defineOperation } from '@/services/serviceOperation'
import { withProcessedFiles } from '@/services/images/subservice/withProcessedFiles'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

export const committeeParticipationOperations = {
    read: defineOperation(committeeParticipationContract.read, {
        read: true,
        authorizerData: async ({ prisma, params }) => ({
            groupId: (await readParticipationOwner(prisma, params.participationId)).groupId
        }),
        operation: async ({ prisma, params }) => {
            const defaultProfileImage = await standardImageCollectionOperations.readStandardImage.internalCall({
                params: { standardImage: 'DEFAULT_PROFILE_IMAGE' },
            })
            const { applications } = await prisma8Of(prisma).orm.public.CommitteeParticipationInApplicationPeriod
                .whereUnique({ id: params.participationId })
                .select('id')
                .include('applications', sent => sent
                    .select('priority', 'text')
                    .include('user', user => user
                        .select('firstname', 'lastname', 'email', 'username')
                        .include('image', image => image.with(withProcessedFiles))))
                .firstOrThrow()
            return applications.map(row => {
                const application = linked('Application', row)
                const { user } = application
                return { ...application, user: { ...user, image: user.image ?? defaultProfileImage } }
            })
        }
    }),
    readAll: defineOperation(committeeParticipationContract.readAll, {
        read: true,
        authorizerData: async ({ prisma, params }) => ({
            groupId: (await prisma8Of(prisma).orm.public.Committee
                .whereUnique({ id: params.committeeId })
                .select('groupId')
                .firstOrThrow()
            ).groupId
        }),
        operation: async ({ prisma, params }) => {
            const participations = await prisma8Of(prisma).orm.public.CommitteeParticipationInApplicationPeriod
                .where({ committeeId: params.committeeId })
                .select('id')
                .include('applications', applications => applications.count())
                .include('applicationPeriod', period => period.select('startDate', 'endDate', 'endPriorityDate'))
                .all()
            return participations.map(participation => {
                const { startDate, endDate, endPriorityDate } =
                    linked('CommitteeParticipationInApplicationPeriod', participation).applicationPeriod
                return {
                    participationId: participation.id,
                    applicationCount: participation.applications,
                    startDate,
                    endDate,
                    endPriorityDate,
                    isOpen: Date.now() > startDate.getTime() && Date.now() < endPriorityDate.getTime(),
                }
            })
        }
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
) {
    const participation = await prisma8Of(prisma).orm.public.CommitteeParticipationInApplicationPeriod
        .whereUnique({ id: participationId })
        .select('paragraphId', 'videoLinkId')
        .include('committee', committee => committee.select('groupId'))
        .firstOrThrow()
    const { paragraphId, videoLinkId, committee } =
        linked('CommitteeParticipationInApplicationPeriod', participation)
    return { paragraphId, videoLinkId, groupId: committee.groupId }
}
