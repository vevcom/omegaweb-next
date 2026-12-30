import { userFieldOrUsersAdmin, userAuth, userIdOrUsersAdmin } from './auth'
import {
    userBioDataSchema,
    userDataFieldSchemas,
    userLookupParamsSchema,
    userParamsFieldSchemas,
    userPasswordSchema,
    userReadBasicParamsSchema,
    userReadPageParamsSchema,
    userRegisterDataSchema,
} from './schemas'
import { mailAddressContract } from '@/services/mail/address/contract'
import { specialCollectionContract } from '@/services/images/subservice/special/contract'
import { cmsParagraphContract } from '@/services/cms/paragraphs/contract'
import { socialIconsContract } from '@/services/socialIcons/contract'
import { categorySearchContract } from '@/services/search/contract'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { z } from 'zod'

const userFieldOrUsersUse = Require.permission('USERS_USE').or().userField()

const id = userParamsFieldSchemas.pick({ id: true })
const username = userParamsFieldSchemas.pick({ username: true })

export const userContract = defineContract('users', {
    create: {
        data: userDataFieldSchemas.pick({
            email: true,
            firstname: true,
            lastname: true,
            username: true,
            emailVerified: true,
        }),
        authorizer: Require.permission('USERS_ADMIN'),
    },
    read: {
        params: userLookupParamsSchema,
        authorizer: userFieldOrUsersAdmin,
    },
    readBasic: {
        params: userReadBasicParamsSchema,
        authorizer: userFieldOrUsersUse,
    },
    readOrNull: {
        params: userLookupParamsSchema,
        authorizer: userFieldOrUsersAdmin,
    },
    readProfile: {
        params: username,
        authorizer: userFieldOrUsersUse,
    },
    // Apart from the reads of a group's members and of an event's registrations, since those also reach some who
    // may not open a profile.
    readRelationshipStatuses: {
        params: userParamsFieldSchemas.pick({ userIds: true }),
        authorizer: Require.permission('USERS_USE'),
    },
    readPage: {
        params: userReadPageParamsSchema,
        authorizer: Require.permission('USERS_USE'),
    },
    readUnarchivedPage: {
        params: userReadPageParamsSchema,
        authorizer: Require.permission('USERS_ADMIN'),
    },
    readArchivedPage: {
        params: userReadPageParamsSchema,
        authorizer: Require.permission('USERS_ADMIN'),
    },
    update: {
        params: z.union([id, username]),
        data: userDataFieldSchemas.partial().pick({
            firstname: true,
            lastname: true,
            username: true,
            mobile: true,
            allergies: true,
            sex: true,
            imageConsent: true,
            relationshipStatusText: true,
            relationshipStatus: true,
        }),
        authorizer: Require.permission('USERS_ADMIN'),
    },
    updateProfile: {
        params: username,
        data: userDataFieldSchemas.partial().pick({
            allergies: true,
            sex: true,
            imageConsent: true,
            relationshipStatusText: true,
            relationshipStatus: true,
        }).extend({
            mobile: userDataFieldSchemas.shape.mobile.or(z.literal('').transform(() => null)).optional(),
        }),
        authorizer: userFieldOrUsersAdmin,
    },
    updateTheme: {
        params: username,
        data: userDataFieldSchemas.pick({ theme: true }),
        // The theme is only ever the session user's own, so not even a user admin sets it for someone else.
        authorizer: Require.userField(),
    },
    vevenMailAddress: mailAddressContract.implement({
        implementationParams: userParamsFieldSchemas.pick({ userId: true }),
        authorizers: {
            read: userAuth.readVevenMailAddress,
            update: userAuth.updateVevenMailAddress,
            updateForwarding: userAuth.updateVevenMailAddressForwarding,
        },
    }),
    updateBioParagraphContent: {
        ...cmsParagraphContract.updateContent.implement({
            implementationParams: userParamsFieldSchemas.pick({ userId: true }),
            authorizer: userIdOrUsersAdmin,
        }),
        // What the form checks. The operation parses with the paragraph's own, so it checks this in its `beforeRun`.
        data: userBioDataSchema,
    },
    updateSocialIcons: socialIconsContract.update.implement({
        implementationParams: userParamsFieldSchemas.pick({ userId: true }),
        authorizer: userIdOrUsersAdmin,
    }),
    updatePassword: {
        params: userParamsFieldSchemas.pick({ id: true }),
        data: userPasswordSchema,
        authorizer: userIdOrUsersAdmin,
    },
    registerNewEmail: {
        params: userParamsFieldSchemas.pick({ id: true, site: true }),
        data: userDataFieldSchemas.pick({ email: true, currentPassword: true }),
        authorizer: userIdOrUsersAdmin,
    },
    search: categorySearchContract.search.implement({ authorizer: Require.permission('USERS_USE') }),
    connectStudentCard: {
        params: userParamsFieldSchemas.pick({ id: true }),
        data: userDataFieldSchemas.pick({ studentCard: true }),
        // A card is connected by the user it belongs to, who scanned it themselves.
        authorizer: Require.userId(),
    },
    disconnectStudentCard: {
        params: userParamsFieldSchemas.pick({ id: true }),
        // A user admin can remove a card for someone else, for example one that was lost.
        authorizer: userIdOrUsersAdmin,
    },
    destroy: {
        params: userParamsFieldSchemas.pick({ id: true }),
        authorizer: Require.permission('USERS_ADMIN'),
    },
    // A user may leave on their own. Only an admin may let them back in.
    archive: {
        params: userParamsFieldSchemas.pick({ id: true }),
        authorizer: userIdOrUsersAdmin,
    },
    unarchive: {
        params: userParamsFieldSchemas.pick({ id: true }),
        authorizer: Require.permission('USERS_ADMIN'),
    },
    register: {
        params: id,
        data: userRegisterDataSchema,
        authorizer: Require.userId(),
    },
    readUserWithBalance: {
        params: userLookupParamsSchema,
        authorizer: Require.permission('LEDGER_ADMIN').or().userField(),
    },
    updateProfileImage: {
        params: username,
        // Only the file: the operation fills in the image's name and alt text itself.
        data: userDataFieldSchemas.pick({ imageFile: true }),
        authorizer: userFieldOrUsersAdmin,
    },
    imageCollection: specialCollectionContract.implement({ authorizers: userAuth.imageCollection }),
})

export const userInternalContract = defineSubContract('usersInternal', {
    readPageOf: { params: userReadPageParamsSchema.merge(userParamsFieldSchemas.pick({ withChatAccount: true })) },
    createDefault: { params: id },
})
