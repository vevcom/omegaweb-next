import '@ow-server-only'
import { revueGroupContract } from './contract'
import { ServiceError } from '@/services/error'
import { implementArticleSectionOperations } from '@/cms/articleSections/implement'
import { articleSectionsRelationsIncluder } from '@/cms/articleSections/constants'

export const revueGroupArticleSection = implementArticleSectionOperations(revueGroupContract.articleSection, {
    authorizerData: async ({ prisma, implementationParams }) => {
        const { committee, revueSubGroup } = await prisma.revueGroup.findUniqueOrThrow({
            where: { id: implementationParams.revueGroupId },
            select: { committee: { select: { groupId: true } }, revueSubGroup: { select: { groupId: true } } },
        })
        const groupId = committee?.groupId ?? revueSubGroup?.groupId
        if (groupId === undefined) throw new ServiceError('SERVER ERROR', 'Revygruppen har verken komité eller undergruppe')
        return { groupId }
    },
    ownedSections: async ({ prisma, implementationParams }) => [
        (await prisma.revueGroup.findUniqueOrThrow({
            where: { id: implementationParams.revueGroupId },
            select: { articleSection: { include: articleSectionsRelationsIncluder } },
        })).articleSection,
    ],
})
