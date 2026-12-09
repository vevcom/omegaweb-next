import { adminOrGroupAdmin, adminOrGroupAdminUnlessPensioned, adminUnlessPensioned, committeeAuth } from './auth'
import { committeeDataFieldSchemas, committeeParamsFieldSchemas } from './schemas'
import { chatSpaceContract } from '@/services/chat/spaces/subservice/contract'
import {
    groupMemberManagementContract,
    groupMembersOrderContract,
    groupMigrationContract,
    groupTypeContract,
} from '@/services/groups/subservice/contract'
import { requireReadMembershipsOfUser } from '@/services/groups/auth'
import { categorySearchContract } from '@/services/search/contract'
import { articleContract } from '@/services/cms/articles/contract'
import { cmsImageAuth } from '@/services/cms/images/auth'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { specialCollectionContract } from '@/services/images/subservice/special/contract'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'
import { z } from 'zod'

const updateArticleImage = cmsImageAuth.updateRule(adminOrGroupAdminUnlessPensioned)

const committee = committeeDataFieldSchemas.pick({
    name: true,
    shortName: true,
})

const logo = committeeDataFieldSchemas.pick({
    imageName: true,
    imageAlt: true,
    imageFile: true,
    imageLicenseId: true,
    imageCredit: true,
})

const committeeId = committeeParamsFieldSchemas.pick({ id: true })
const committeeShortName = committeeParamsFieldSchemas.pick({ shortName: true })
const committeeGroupId = committeeParamsFieldSchemas.pick({ groupId: true })

export const committeeContract = defineContract('committees', {
    create: {
        // The logo may be left out, and the committee then shows the default committee logo. A form
        // sends the alt text it was not given as empty.
        data: committee.merge(logo.partial()).extend({
            imageAlt: committeeDataFieldSchemas.shape.imageAlt.or(z.literal('')).optional(),
        }),
        authorizer: Require.permission('COMMITTEE_ADMIN'),
    },
    readAll: {
        authorizer: Require.permission('COMMITTEE_USE'),
    },
    read: {
        params: z.union([committeeId, committeeShortName]),
        authorizer: Require.permission('COMMITTEE_USE'),
    },
    readArticle: {
        params: committeeShortName,
        authorizer: Require.permission('COMMITTEE_USE'),
    },
    readParagraph: {
        params: committeeShortName,
        authorizer: Require.permission('COMMITTEE_USE'),
    },
    update: {
        params: committeeId,
        data: committee.partial(),
        authorizer: adminUnlessPensioned,
    },
    updateLogo: {
        params: committeeShortName,
        data: logo,
        authorizer: adminOrGroupAdminUnlessPensioned,
    },
    destroy: {
        params: committeeId,
        authorizer: adminUnlessPensioned,
    },
    reorder: {
        data: committeeDataFieldSchemas.pick({ committeeIds: true }),
        authorizer: Require.permission('COMMITTEE_ADMIN'),
    },
    updateParagraphContent: cmsParagraphContract.updateContent.implement({
        implementationParams: committeeShortName,
        authorizer: adminOrGroupAdminUnlessPensioned,
    }),
    article: articleContract.implement({
        implementationParams: committeeShortName,
        authorizers: {
            update: adminOrGroupAdminUnlessPensioned,
            addSection: adminOrGroupAdminUnlessPensioned,
            reorderSections: adminOrGroupAdminUnlessPensioned,
            coverImage: updateArticleImage,
            sections: {
                update: adminOrGroupAdminUnlessPensioned,
                addPart: adminOrGroupAdminUnlessPensioned,
                removePart: adminOrGroupAdminUnlessPensioned,
                cmsParagraph: adminOrGroupAdminUnlessPensioned,
                cmsImage: updateArticleImage,
                cmsLink: adminOrGroupAdminUnlessPensioned,
            },
        },
    }),
    imageCollection: specialCollectionContract.implement({ authorizers: committeeAuth.imageCollection }),
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: committeeAuth.readExpanded,
            readMembers: committeeAuth.readMembers,
            readMembershipsOfUser: requireReadMembershipsOfUser('COMMITTEE_USE'),
        },
    }),
    members: groupMemberManagementContract.implement({
        authorizers: {
            addMembers: adminOrGroupAdminUnlessPensioned,
            removeMembers: adminOrGroupAdminUnlessPensioned,
            setMemberAdmin: adminOrGroupAdminUnlessPensioned,
            setMemberTitle: adminOrGroupAdminUnlessPensioned,
            destroyMembership: adminOrGroupAdminUnlessPensioned,
        },
    }),
    reorderMembers: groupMembersOrderContract.reorderMembers.implement({ authorizer: adminOrGroupAdminUnlessPensioned }),
    migration: groupMigrationContract.implement({
        authorizers: {
            migrateGroup: adminOrGroupAdminUnlessPensioned,
            pension: Require.permission('COMMITTEE_ADMIN'),
        },
    }),
    readChatSpace: {
        params: committeeGroupId,
        authorizer: adminOrGroupAdmin,
    },
    createChatSpace: {
        params: committeeGroupId,
        authorizer: adminOrGroupAdminUnlessPensioned,
    },
    chatSpace: chatSpaceContract.implement({
        implementationParams: committeeGroupId,
        authorizers: {
            read: adminOrGroupAdmin,
            readMembers: adminOrGroupAdmin,
            readRooms: adminOrGroupAdmin,
            destroy: adminOrGroupAdmin,
            readAddableUsers: adminOrGroupAdmin,
            addMembers: adminOrGroupAdmin,
            removeMembers: adminOrGroupAdmin,
            createRoom: adminOrGroupAdmin,
            updateRoom: adminOrGroupAdmin,
            destroyRoom: adminOrGroupAdmin,
            addRoomMembers: adminOrGroupAdmin,
            removeRoomMembers: adminOrGroupAdmin,
        },
    }),
    search: categorySearchContract.search.implement({ authorizer: Require.permission('COMMITTEE_USE') }),
})
