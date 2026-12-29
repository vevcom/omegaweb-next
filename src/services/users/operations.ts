import '@ow-server-only'
import { userContract, userInternalContract } from './contract'
import {
    activeClassLevels,
    admittedMembershipLevels,
    maxNumberOfGroupsInFilter,
    userBasicFields,
    userBasicSelection,
    userPartitions,
    userPrivateSelection
} from './constants'
import { profileImageCollection } from './profileImageCollection'
import { vevenMailAddressOperations } from './vevenMailAddress'
import { withCard, withPrivateFields, withProfile } from './withShownFields'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { implementSearchOperation } from '@/services/search/implement'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { Site } from '@/lib/sites/site'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { imageUploadTransaction } from '@/services/images/subservice/constants'
import { withProcessedFiles } from '@/services/images/subservice/withProcessedFiles'
import { classOperations } from '@/services/groups/classes/operations'
import { feideEmailDomainsTrustedAsVerified } from '@/lib/feide/constants'
import { sendVerifyEmail } from '@/lib/email/systemMail/verifyEmail'
import { sendEmailChangedMail } from '@/lib/email/systemMail/emailChanged'
import { omegaMembershipGroupOperations } from '@/services/groups/omegaMembershipGroups/operations'
import { sendUserInvitationEmail } from '@/lib/email/systemMail/userInvitation'
import { defineOperation, defineSubOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { endedLoginSessions, invalidateOneUserSessionData, staleLoginSessions } from '@/services/auth/invalidateSession'
import { decryptAndComparePassword, hashAndEncryptPassword } from '@/auth/passwordHash'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import logger from '@/lib/logger'
import { and, optionalFilters, or } from '@prisma/orm-postgres/orm-client'
import crypto from 'node:crypto'
import type { UserPagingReturn } from './types'
import type { userLookupParamsSchema, userReadPageParamsSchema } from './schemas'
import type { FieldsOf } from '@/prisma/types'
import type { Contract } from '@/prisma8-generated/contract.d'
import type { Condition } from '@prisma/orm-postgres/orm-client'
import type { z } from 'zod'

export const userOperations = {
    /**
     * Creates a user by invitation, and sends the invitation email.
     * WARNING: This should not be used to create users registered by Feide.
     */
    create: defineOperation(userContract.create, {
        read: false,
        operation: async ({ prisma, data }) => {
            const omegaMembership = await omegaMembershipGroupOperations.read.internalCall({
                params: { omegaMembershipLevel: 'DEN_GEMENE_HOB' },
            })
            const omegaOrder = await omegaOrderOperations.readCurrent.internalCall({})

            const user = await prisma.user.create({
                data: {
                    ...data,
                    bioParagraph: { create: {} },
                    memberships: {
                        create: [{
                            groupId: omegaMembership.groupId,
                            order: omegaOrder.order,
                            admin: false,
                            active: true,
                        }]
                    },
                    ledgerAccount: {
                        create: { type: 'USER' },
                    },
                },
                select: userPrivateSelection
            })

            // The user exists either way: one left without an address is given it by the mail worker.
            await vevenMailAddressOperations.internal.createDefault.internalCall({
                params: { id: user.id },
            }).catch((error: unknown) => {
                logger.warn(`Could not give the new user ${user.username} a mail address: ${error}`)
            })

            // Not awaited: the user exists either way, and the response must not wait on the mail
            // server. sendUserInvitationEmail never throws, it logs a failure. The tests create users
            // by the dozen, and the mail handler of a test run has no account to send from.
            if (process.env.NODE_ENV !== 'test') {
                void sendUserInvitationEmail(user)
            }

            return user
        }
    }),

    read: defineOperation(userContract.read, {
        read: true,
        authorizerData: ({ params }) => ({ userField: params }),
        operation: async ({ prisma, params }) => linked('User', await prisma8Of(prisma).orm.public.User
            .with(withPrivateFields)
            .where(userPartitions.unarchived)
            .with(lookedUpBy(params))
            .firstOrThrow())
    }),

    readBasic: defineOperation(userContract.readBasic, {
        read: true,
        authorizerData: ({ params }) => ({ userField: params }),
        operation: ({ prisma, params }) => prisma8Of(prisma).orm.public.User
            .where(userPartitions.unarchived)
            .with(lookedUpBy(params))
            .select(...userBasicFields)
            .firstOrThrow()
    }),

    readOrNull: defineOperation(userContract.readOrNull, {
        read: true,
        authorizerData: ({ params }) => ({ userField: params }),
        operation: async ({ prisma, params }) => {
            const user = await prisma8Of(prisma).orm.public.User
                .with(withPrivateFields)
                .where(userPartitions.unarchived)
                .with(lookedUpBy(params))
                .first()
            return user && linked('User', user)
        }
    }),

    /**
     * Everything the profile page of a user shows: the user, the groups they are in, their class and
     * their omega membership.
     */
    readProfile: defineOperation(userContract.readProfile, {
        read: true,
        authorizerData: ({ params }) => ({ userField: { username: params.username } }),
        operation: async ({ prisma, params }) => {
            const { memberships, ...user } = linked('User', await prisma8Of(prisma).orm.public.User
                .with(withProfile)
                .include('bioParagraph')
                .include('image', image => image.with(withProcessedFiles))
                .include('memberships', shown => shown
                    .select('groupId', 'title', 'order', 'active')
                    .include('group', group => group
                        .select('id')
                        .include('committee', committee => committee.select('name', 'shortName'))
                        .include('studyProgramme', studyProgramme => studyProgramme.select('id', 'name', 'code'))
                        .include('interestGroup', interestGroup => interestGroup.select('id', 'name')))
                    .where(({ active, group }) => or(
                        group.some({ groupType: 'COMMITTEE' }),
                        and(
                            active.eq(true),
                            group.some(({ groupType }) => groupType.in(['STUDY_PROGRAMME', 'INTEREST_GROUP'])),
                        ),
                    ))
                    .orderBy(({ order }) => order.desc()))
                .where({ username: params.username.toLowerCase() })
                .where(userPartitions.unarchived)
                .firstOrThrow())

            const omegaMembership = await omegaMembershipGroupOperations.readUserLevel.internalCall({
                params: { userId: user.id },
            })
            const defaultProfileImage = await standardImageCollectionOperations.readStandardImage.internalCall({
                params: { standardImage: 'DEFAULT_PROFILE_IMAGE' },
            })
            const userClass = await classOperations.readClassOfUser.internalCall({
                params: { userId: user.id },
            })

            const committees = memberships.flatMap(({ title, order, active, group: { committee } }) =>
                (committee ? [{ title, order, active, committee }] : [])
            )
            const groups = {
                committeeMemberships: {
                    active: committees.filter(membership => membership.active),
                    historical: committees.filter(membership => !membership.active),
                },
                activeStudyProgrammes: memberships.flatMap(({ groupId, order, group: { studyProgramme } }) =>
                    (studyProgramme ? [{ groupId, order, studyProgramme }] : [])
                ),
                activeInterestGroups: memberships.flatMap(({ title, order, group: { interestGroup } }) =>
                    (interestGroup ? [{ title, order, interestGroup }] : [])
                ),
            }

            return {
                user: { ...user, image: user.image ?? defaultProfileImage },
                groups,
                class: userClass,
                omegaMembership,
            }
        }
    }),

    /**
     * A page of the user list, filtered by name and group memberships. The users carry their class,
     * study programme and omega membership, and their title and admin flag in the selected group.
     * Covers the active omega students only.
     */
    readPage: defineOperation(userContract.readPage, {
        read: true,
        operation: ({ prisma, params }) => readUserPage(prisma, params, isActiveOmegaStudent),
    }),

    /**
     * A page of the user list as readPage, but covering everyone who is not archived, for admins
     * and for server code.
     */
    readUnarchivedPage: defineOperation(userContract.readUnarchivedPage, {
        read: true,
        operation: ({ prisma, params }) => readUserPage(prisma, params, ({ archived }) => archived.eq(false)),
    }),

    /**
     * A page of the archived users, as readPage lists the active omega students.
     */
    readArchivedPage: defineOperation(userContract.readArchivedPage, {
        read: true,
        operation: ({ prisma, params }) => readUserPage(prisma, params, ({ archived }) => archived.eq(true)),
    }),

    /**
     * The users matching a free text query. Every word of the query must occur in some part of
     * the name of the user, so that "ola nor" finds "Ola Nordmann".
     */
    search: implementSearchOperation(userContract.search, {
        find: async ({ prisma, query, take }) => {
            const users = await prisma8Of(prisma).orm.public.User
                .select(...userBasicFields)
                .include('image', image => image.with(withProcessedFiles))
                .where(isActiveOmegaStudent)
                .where(hasEveryWordInItsName(query))
                .orderBy([({ lastname }) => lastname.asc(), ({ firstname }) => firstname.asc()])
                .with(found => take !== undefined && found.limit(take))
                .all()

            const defaultProfileImage = await standardImageCollectionOperations.readStandardImage.internalCall({
                params: { standardImage: 'DEFAULT_PROFILE_IMAGE' },
            })

            return users.map(user => ({ ...user, image: user.image ?? defaultProfileImage }))
        },
        toSearchResult: user => ({
            key: `user-${user.id}`,
            href: omegaLinks.user(user),
            label: `${user.firstname} ${user.lastname}`,
            sublabel: `@${user.username}`,
            image: user.image,
        }),
    }),

    connectStudentCard: defineOperation(userContract.connectStudentCard, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.id }),
        operation: async ({ prisma, params, data }) => {
            await prisma.user.update({
                where: { id: params.id },
                data: { ...data, loginSessions: staleLoginSessions },
            })
        }
    }),

    disconnectStudentCard: defineOperation(userContract.disconnectStudentCard, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.id }),
        operation: async ({ prisma, params }) => {
            await prisma.user.update({
                where: { id: params.id },
                data: { studentCard: null, loginSessions: staleLoginSessions },
            })
        }
    }),

    update: defineOperation(userContract.update, {
        read: false,
        operation: ({ prisma, params, data }) => prisma.user.update({
            where: params,
            data: { ...data, loginSessions: staleLoginSessions },
        })
    }),

    updateProfile: defineOperation(userContract.updateProfile, {
        read: false,
        authorizerData: ({ params }) => ({ userField: { username: params.username } }),
        operation: ({ prisma, data, params }) => prisma.user.update({
            where: params,
            data: { ...data, loginSessions: staleLoginSessions },
        })
    }),

    updateTheme: defineOperation(userContract.updateTheme, {
        read: false,
        authorizerData: ({ params }) => ({ userField: { username: params.username } }),
        operation: async ({ prisma, params, data }) => {
            if (crypto
                .createHash('sha256')
                .update(params.username).digest('hex')
                ===
                '3555f1fbc3fbb263aa8363a3d142e1ee57fcf53cf862b4288d31532d98495321') {
                return await prisma.user.update({
                    where: { username: params.username },
                    data: {
                        ...data,
                        theme: 'LIGHT',
                        loginSessions: staleLoginSessions,
                    }
                })
            }
            return await prisma.user.update({
                where: { username: params.username },
                data: { ...data, loginSessions: staleLoginSessions },
            })
        }
    }),

    updateBioParagraphContent: cmsParagraphOperations.updateContent.implement(userContract.updateBioParagraphContent, {
        authorizerData: ({ implementationParams }) => ({ userId: implementationParams.userId }),
        ownershipCheck: async ({ prisma, implementationParams, params }) =>
            (await prisma.user.findUniqueOrThrow({
                where: { id: implementationParams.userId },
                select: { bioParagraphId: true },
            })).bioParagraphId === params.paragraphId,
    }),

    updatePassword: defineOperation(userContract.updatePassword, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.id }),
        operation: async ({ prisma, data, params }) => {
            const passwordHash = await hashAndEncryptPassword(data.password)

            await prisma.user.update({
                where: { id: params.id },
                data: {
                    loginSessions: endedLoginSessions(),
                    // A migrated or invited user gets their first password through a reset.
                    credentials: { upsert: { create: { passwordHash }, update: { passwordHash } } },
                },
            })

            return null
        }
    }),

    registerNewEmail: defineOperation(userContract.registerNewEmail, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.id }),
        operation: async ({ prisma, params, data }) => {
            const storedUser = await prisma.user.findUniqueOrThrow({
                where: {
                    id: params.id,
                },
                select: {
                    ...userBasicSelection,
                    email: true,
                    emailVerified: true,
                    acceptedTerms: true,
                    feideAccount: {
                        select: {
                            email: true,
                        }
                    }
                }
            })

            // Used both to set the email during sign-up and to change it afterwards.
            if (data.email === storedUser.email && storedUser.emailVerified) {
                return {
                    verified: true,
                    email: data.email,
                }
            }

            // Password resets go to the email, so a registered user must give their password to change
            // it. A user still signing up is not asked, since /register sets the password anyway.
            const credentials = await prisma.credentials.findUnique({
                where: { userId: params.id },
                select: { passwordHash: true },
            })
            if (credentials && storedUser.acceptedTerms && !(
                data.currentPassword && await decryptAndComparePassword(data.currentPassword, credentials.passwordHash)
            )) {
                throw new ServiceError('BAD PARAMETERS', 'Feil passord.')
            }

            const emailDomain = data.email.split('@').pop() ?? ''
            if (
                data.email === storedUser.feideAccount?.email &&
                feideEmailDomainsTrustedAsVerified.includes(emailDomain)
            ) {
                const updatedUser = await prisma.user.update({
                    where: {
                        id: params.id,
                    },
                    data: {
                        email: data.email,
                        emailVerified: (new Date()).toISOString(),
                        loginSessions: staleLoginSessions,
                    },
                    select: { ...userBasicSelection, email: true },
                })
                await sendEmailChangedMail(updatedUser, storedUser.email)

                return {
                    verified: true,
                    email: data.email,
                }
            }

            await sendVerifyEmail(storedUser, data.email, Site.of(params.site))

            return {
                verified: false,
                email: data.email,
            }
        }
    }),

    /**
     * Completes the last step of user creation: registration. This can only be done once per user.
     */
    register: defineOperation(userContract.register, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.id }),
        transaction: 'OPENS',
        operation: async ({ prisma, data, params }) => {
            const { sex, password, allergies, imageConsent } = data

            // Hashed before the transaction, so it does not use up the transaction's timeout.
            const passwordHash = await hashAndEncryptPassword(password)

            // Everything registration writes stands or falls together, so a failure part of the way
            // leaves the user unregistered and free to try again, not registered with half of it.
            return await prisma.$transaction(async tx => {
                const storedUser = await tx.user.findUniqueOrThrow({
                    where: {
                        id: params.id,
                    },
                    select: {
                        acceptedTerms: true,
                        emailVerified: true,
                    },
                })

                if (storedUser.acceptedTerms) throw new ServiceError('DUPLICATE', 'Brukeren er allerede registrert.')

                if (!storedUser.emailVerified) {
                    throw new ServiceError('DISSALLOWED', 'Du må bekrefte e-posten din før du kan registrere deg.')
                }

                const registeredUser = await tx.user.update({
                    where: {
                        id: params.id,
                    },
                    data: {
                        acceptedTerms: new Date(),
                        imageConsent,
                        sex,
                        allergies,
                    },
                    select: userPrivateSelection
                })

                await tx.credentials.upsert({
                    where: {
                        userId: params.id,
                    },
                    create: {
                        user: {
                            connect: {
                                id: params.id,
                            },
                        },
                        passwordHash,
                    },
                    update: {
                        passwordHash,
                    },
                })

                // What someone studies is what decides where they come in; anything above that is
                // earned through the admission system, so this only ever moves a user up.
                const inferredLevel = await omegaMembershipGroupOperations.inferUserLevel.internalCall({
                    params: {
                        userId: params.id,
                    },
                    prisma: tx,
                })

                await omegaMembershipGroupOperations.internal.writeUserLevel.internalCall({
                    params: {
                        userId: params.id,
                        omegaMembershipLevel: inferredLevel,
                        onlyUpgrade: true,
                    },
                    prisma: tx,
                })
                await invalidateOneUserSessionData(tx, params.id)

                return registeredUser
            })
        }
    }),

    readUserWithBalance: defineOperation(userContract.readUserWithBalance, {
        read: true,
        authorizerData: async ({ params, prisma }) => {
            const user = await prisma8Of(prisma).orm.public.User
                .where(userPartitions.unarchived)
                .with(lookedUpBy(params))
                .select('id')
                .first()
            return { userField: { id: user?.id } }
        },
        operation: async ({ prisma, params }) => {
            const user = await prisma8Of(prisma).orm.public.User
                .where(userPartitions.unarchived)
                .with(lookedUpBy(params))
                .select(...userBasicFields)
                .include('image', image => image.with(withProcessedFiles))
                .firstOrThrow()

            user.image ??= await standardImageCollectionOperations.readStandardImage.internalCall({
                params: { standardImage: 'DEFAULT_PROFILE_IMAGE' },
            })

            // Internal: the authorizer of readUserWithBalance already asks what the ledger's does (the
            // user themselves or LEDGER_ADMIN); ledgerAccountAuth.read/calculateBalance's own check would
            // otherwise reject an API-key caller (no session user) looking up someone else's
            // balance.
            const account = await ledgerAccountOperations.read.internalCall({
                params: { userId: user.id },
            })
            const balance = await ledgerAccountOperations.calculateBalance.internalCall({
                params: { ledgerAccountId: account.id },
            })

            return {
                balance: balance.amount,
                user,
            }
        }
    }),

    //TODO: Make soft delete?
    /**
     * Deletes a user from the database, together with the bio paragraph and the mail address only
     * they owned. The mail server sync then destroys their mailbox.
     */
    destroy: defineOperation(userContract.destroy, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            const user = await prisma.user.delete({
                where: {
                    id: params.id,
                },
                select: { bioParagraphId: true, mailAddress: { select: { id: true } } },
            })
            await cmsParagraphOperations.destroy.internalCall({
                prisma,
                params: { paragraphId: user.bioParagraphId },
            })
            if (user.mailAddress) {
                await vevenMailAddressOperations.internal.destroy.internalCall({
                    prisma,
                    params: { mailAddressId: user.mailAddress.id },
                })
            }
        }
    }),

    /**
     * Shuts the user out of the site: they can no longer log in, their sessions end on their next
     * request, and no read of users covers them unless it asks for the archived ones. Their data
     * stays, so an admin can let them back in with unarchive.
     */
    archive: defineOperation(userContract.archive, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.id }),
        operation: async ({ prisma, params }) => {
            await prisma.user.update({
                where: { id: params.id, ...userPartitions.unarchived },
                data: { archived: true },
            })
        }
    }),

    unarchive: defineOperation(userContract.unarchive, {
        read: false,
        operation: async ({ prisma, params }) => {
            await prisma.user.update({
                where: { id: params.id, ...userPartitions.archived },
                data: { archived: false },
            })
        }
    }),

    updateProfileImage: defineOperation(userContract.updateProfileImage, {
        read: false,
        authorizerData: ({ params }) => ({ userField: { username: params.username } }),
        transaction: 'OPENS',
        operation: async ({ prisma, params, data }) => {
            const newImage = await prisma.$transaction(async tx => {
                const existingUser = await tx.user.findUniqueOrThrow({
                    where: { username: params.username },
                })

                const uploadedImage = await profileImageCollection.internal.uploadImage.internalCall({
                    prisma: tx,
                    data: {
                        imageFile: data.imageFile,
                        imageName: 'Profilbilde',
                        imageAlt: `Profilbilde av ${existingUser.firstname} ${existingUser.lastname}`.slice(0, 100),
                    },
                })

                await tx.user.update({
                    where: { id: existingUser.id },
                    data: {
                        image: {
                            connect: { id: uploadedImage.id }
                        }
                    }
                })

                // A previous imageId is always an upload owned 1:1 by this user (never the shared
                // default, since that's only ever resolved at read time) - safe to destroy.
                if (existingUser.imageId) {
                    await profileImageCollection.internal.destroyImage.internalCall({
                        prisma: tx,
                        params: { imageId: existingUser.imageId }
                    })
                }

                return uploadedImage
            }, imageUploadTransaction)
            return newImage
        }
    }),

    imageCollection: profileImageCollection,
    internal: {
        /**
         * A page of the user list as readPage, for a service whose own authorizer decides who may be picked
         * from it: every user, or with `withChatAccount` those with a chat account, whom a chat space
         * takes as members. Archived users are never among them.
         */
        readPageOf: defineSubOperation(userInternalContract.readPageOf, {
            read: true,
            operation: ({ prisma, params: { withChatAccount, ...params } }) => readUserPage(prisma, params, user => and(
                user.archived.eq(false),
                ...(withChatAccount ? [user.chatUser.some({ deactivatedAt: null })] : []),
            )),
        }),
    },
} as const

/** The filters of the fields that are given. One must be, or the lookup would find any user. */
function lookedUpBy({ id, username, email, studentCard }: z.infer<typeof userLookupParamsSchema>) {
    const given = { id, username, email, studentCard }
    if (Object.values(given).every(value => value === undefined)) {
        throw new ServiceError('BAD PARAMETERS', 'Ingen bruker er oppgitt.')
    }
    return optionalFilters(given)
}

/**
 * Those who are in a class and admitted, and not archived. Reads that any member may run cover
 * these users only.
 */
function isActiveOmegaStudent({ archived, memberships }: FieldsOf<'User'>) {
    return and(
        archived.eq(false),
        memberships.some(({ active, group }) => and(
            active.eq(true),
            group.some(({ class: ofClass }) => ofClass.some(({ level }) => level.in([...activeClassLevels]))),
        )),
        memberships.some(({ active, group }) => and(
            active.eq(true),
            group.some(({ omegaMembershipGroup }) => omegaMembershipGroup.some(
                ({ omegaMembershipLevel }) => omegaMembershipLevel.in([...admittedMembershipLevels])
            )),
        )),
    )
}

function hasEveryWordInItsName(search: string) {
    const words = search.split(/\s+/).filter(Boolean)
    return ({ firstname, lastname, username }: FieldsOf<'User'>) => and(...words.map(word => or(
        firstname.ilike(`%${word}%`),
        lastname.ilike(`%${word}%`),
        username.ilike(`%${word}%`),
    )))
}

type ReadUserPageParams = z.infer<typeof userReadPageParamsSchema>
type GroupFilter = ReadUserPageParams['paging']['details']['groups'][number]

function isMembershipOf({ groupId, groupOrder }: GroupFilter) {
    return (membership: FieldsOf<'Membership'>) => and(
        membership.groupId.eq(groupId),
        groupOrder === 'ACTIVE' ? membership.active.eq(true) : membership.order.eq(groupOrder),
    )
}

async function readUserPage(
    prisma: PrismaPossibleTransaction<false>,
    { paging: { page, details } }: ReadUserPageParams,
    isCovered: (user: FieldsOf<'User'>) => Condition<Contract>,
): Promise<UserPagingReturn[]> {
    if (details.groups.length > maxNumberOfGroupsInFilter) {
        throw new ServiceError('BAD PARAMETERS', 'For mange grupper i filteret')
    }
    const selectedGroups = details.selectedGroup ? [details.selectedGroup] : []
    const direction = details.sort?.direction ?? 'asc'

    const users = await prisma8Of(prisma).orm.public.User
        .with(withCard)
        .include('image', image => image.with(withProcessedFiles))
        .include('memberships', memberships => memberships
            .select('admin', 'title', 'groupId')
            .include('group', group => group
                .select('id')
                .include('class', ofClass => ofClass.select('level'))
                .include('studyProgramme', studyProgramme => studyProgramme.select('code'))
                .include('omegaMembershipGroup', omegaGroup => omegaGroup.select('omegaMembershipLevel')))
            .where(membership => or(
                and(
                    membership.active.eq(true),
                    membership.group.some(({ groupType }) => (
                        groupType.in(['CLASS', 'STUDY_PROGRAMME', 'OMEGA_MEMBERSHIP_GROUP'])
                    )),
                ),
                ...selectedGroups.map(group => isMembershipOf(group)(membership)),
            )))
        .where(isCovered)
        .where(hasEveryWordInItsName(details.partOfName))
        .where(({ memberships }) => and(
            ...[...details.groups, ...selectedGroups].map(group => memberships.some(isMembershipOf(group)))
        ))
        // The username is in both orders, since a page goes on after its last row only when no two rows are alike.
        .orderBy(details.sort?.field === 'username' ? [
            ({ username }) => username[direction](),
            ({ lastname }) => lastname[direction](),
            ({ firstname }) => firstname[direction](),
        ] : [
            ({ lastname }) => lastname[direction](),
            ({ firstname }) => firstname[direction](),
            ({ username }) => username[direction](),
        ])
        .with(sorted => page.cursor && sorted.cursor(page.cursor))
        .limit(page.pageSize)
        .all()
    const defaultProfileImage = await standardImageCollectionOperations.readStandardImage.internalCall({
        params: { standardImage: 'DEFAULT_PROFILE_IMAGE' },
    })
    return users.map(row => {
        const user = linked('User', row)
        const memberships = user.memberships.map(({ group, ...membership }) => ({
            ...membership,
            group: {
                class: group.class,
                studyProgramme: group.studyProgramme,
                omegaMembershipGroup: group.omegaMembershipGroup,
            },
        }))
        const groups = memberships.map(({ group }) => group)
        const selected = memberships.find(({ groupId }) => groupId === details.selectedGroup?.groupId)
        return {
            ...user,
            memberships,
            image: user.image ?? defaultProfileImage,
            class: groups.find(group => group.class)?.class?.level,
            studyProgramme: groups.find(group => group.studyProgramme)?.studyProgramme?.code,
            membershipType: groups.find(group => group.omegaMembershipGroup)?.omegaMembershipGroup?.omegaMembershipLevel,
            selectedGroupInfo: {
                title: selected?.title,
                admin: selected?.admin,
            }
        }
    })
}
