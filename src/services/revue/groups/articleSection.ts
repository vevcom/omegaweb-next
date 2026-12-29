import '@ow-server-only'
import { revueGroupContract } from './contract'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { ServiceError } from '@/services/error'
import { implementArticleSectionOperations } from '@/cms/articleSections/implement'
import { withPartIds } from '@/cms/articleSections/withPartIds'

export const revueGroupArticleSection = implementArticleSectionOperations(revueGroupContract.articleSection, {
    authorizerData: async ({ prisma, implementationParams }) => {
        const { committee, revueSubGroup } = await prisma8Of(prisma).orm.public.RevueGroup
            .whereUnique({ id: implementationParams.revueGroupId })
            .select('id')
            .include('committee', committeeOfGroup => committeeOfGroup.select('groupId'))
            .include('revueSubGroup', subGroup => subGroup.select('groupId'))
            .firstOrThrow()
        const groupId = committee?.groupId ?? revueSubGroup?.groupId
        if (groupId === undefined) throw new ServiceError('SERVER ERROR', 'Revygruppen har verken komité eller undergruppe')
        return { groupId }
    },
    ownedSections: async ({ prisma, implementationParams }) => {
        const revueGroup = await prisma8Of(prisma).orm.public.RevueGroup
            .whereUnique({ id: implementationParams.revueGroupId })
            .select('id')
            .include('articleSection', articleSection => articleSection.with(withPartIds))
            .firstOrThrow()
        return [linked('RevueGroup', revueGroup).articleSection]
    },
})
