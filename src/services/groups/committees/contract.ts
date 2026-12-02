import { adminOrGroupAdminUnlessPensioned, committeeAuth } from './auth'
import { committeeDataFieldSchemas, committeeSchemas } from './schemas'
import { chatSpaceContract } from '@/services/chat/spaces/subservice/contract'
import { groupMembersOrderContract, groupMigrationContract, groupTypeContract } from '@/services/groups/contract'
import { requireReadMembershipsOfUser } from '@/services/groups/auth'
import { categorySearchContract } from '@/services/search/contract'
import { articleContract } from '@/services/cms/articles/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const updateArticleImage = cmsImageAuth.updateRule(committeeAuth.updateArticle)

export const committeeContract = defineContract('committees', {
    reorder: {
        data: committeeDataFieldSchemas.pick({ committeeIds: true }),
        authorizer: Require.permission('COMMITTEE_ADMIN'),
    },
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: committeeAuth.readExpanded,
            readMembers: committeeAuth.readMembers,
            readMembershipsOfUser: requireReadMembershipsOfUser('COMMITTEE_USE'),
        },
    }),
    reorderMembers: groupMembersOrderContract.reorderMembers.implement({ authorizer: committeeAuth.reorderMembers }),
    migration: groupMigrationContract.implement({
        authorizers: {
            migrateGroup: adminOrGroupAdminUnlessPensioned,
            pension: Require.permission('COMMITTEE_ADMIN'),
        },
    }),
    chatSpace: chatSpaceContract.implement({
        implementationParams: committeeSchemas.params.chatSpace,
        authorizers: {
            read: committeeAuth.readChatSpace,
            readMembers: committeeAuth.readChatSpace,
            readRooms: committeeAuth.readChatSpace,
            destroy: committeeAuth.destroyChatSpace,
            readAddableUsers: committeeAuth.setChatSpaceMembers,
            addMembers: committeeAuth.setChatSpaceMembers,
            removeMembers: committeeAuth.setChatSpaceMembers,
            createRoom: committeeAuth.setChatSpaceRooms,
            updateRoom: committeeAuth.setChatSpaceRooms,
            destroyRoom: committeeAuth.setChatSpaceRooms,
            addRoomMembers: committeeAuth.setChatSpaceRooms,
            removeRoomMembers: committeeAuth.setChatSpaceRooms,
        },
    }),
    search: categorySearchContract.search.implement({ authorizer: Require.permission('COMMITTEE_USE') }),
    article: articleContract.implement({
        implementationParams: committeeSchemas.params.article,
        authorizers: {
            update: committeeAuth.updateArticle,
            addSection: committeeAuth.updateArticle,
            reorderSections: committeeAuth.updateArticle,
            coverImage: updateArticleImage,
            sections: {
                update: committeeAuth.updateArticle,
                addPart: committeeAuth.updateArticle,
                removePart: committeeAuth.updateArticle,
                cmsParagraph: committeeAuth.updateArticle,
                cmsImage: updateArticleImage,
                cmsLink: committeeAuth.updateArticle,
            },
        },
    }),
})
