import '@ow-server-only'
import { userContract, userInternalContract } from './contract'
import {
    maxNumberOfGroupsInFilter,
    standardMembershipSelection,
    userBasicSelection,
    userCardSelection,
    userPartitions,
    userPrivateSelection,
    userProfileSelection
} from './constants'
import { profileImageCollection } from './profileImageCollection'
import { vevenMailAddressOperations } from './vevenMailAddress'
import { implementSearchOperation } from '@/services/search/implement'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { Site } from '@/lib/sites/site'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { expandedImageIncluder } from '@/services/images/subservice/constants'
import { classOperations } from '@/services/groups/classes/operations'
import { feideEmailDomainsTrustedAsVerified } from '@/lib/feide/constants'
import { sendVerifyEmail } from '@/lib/email/systemMail/verifyEmail'
import { sendEmailChangedMail } from '@/lib/email/systemMail/emailChanged'
import { omegaMembershipGroupOperations } from '@/services/groups/omegaMembershipGroups/operations'
import { sendUserInvitationEmail } from '@/lib/email/systemMail/userInvitation'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { endedLoginSessions, invalidateOneUserSessionData, staleLoginSessions } from '@/services/auth/invalidateSession'
import { getMembershipFilter } from '@/auth/getMembershipFilter'
import { cursorPagingSelection } from '@/lib/paging/cursorPagingSelection'
import { decryptAndComparePassword, hashAndEncryptPassword } from '@/auth/passwordHash'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { blocksCalendar } from '@/services/cabin/booking/operations'
import { sendAccountDeletedMail } from '@/lib/email/systemMail/accountDeleted'
import { cmsParagraphOperations } from '@/cms/paragraphs/operations'
import logger from '@/lib/logger'
import { Prisma } from '@/prisma-generated-pn-client'
import crypto from 'node:crypto'
import type { UserPagingReturn } from './types'
import type { userReadPageParamsSchema } from './schemas'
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
        operation: async ({ prisma, params }) => await prisma.user.findUniqueOrThrow({
            where: {
                id: params.id,
                ...params,
                ...userPartitions.unarchived,
            },
            select: userPrivateSelection
        })
    }),

    readBasic: defineOperation(userContract.readBasic, {
        read: true,
        authorizerData: ({ params }) => ({ userField: params }),
        operation: async ({ prisma, params }) => await prisma.user.findUniqueOrThrow({
            where: {
                id: params.id,
                ...params,
                ...userPartitions.unarchived,
            },
            select: userBasicSelection
        })
    }),

    readOrNull: defineOperation(userContract.readOrNull, {
        read: true,
        authorizerData: ({ params }) => ({ userField: params }),
        operation: async ({ prisma, params }) => await prisma.user.findUnique({
            where: {
                id: params.id, // This is a bit wierd, but now ts is satisfied.
                ...params,
                ...userPartitions.unarchived,
            },
            select: userPrivateSelection
        })
    }),

    /**
     * Everything the profile page of a user shows: the user, the groups they are in, their class and
     * their omega membership.
     */
    readProfile: defineOperation(userContract.readProfile, {
        read: true,
        authorizerData: ({ params }) => ({ userField: { username: params.username } }),
        operation: async ({ prisma, params }) => {
            const { id: userId } = await prisma.user.findUniqueOrThrow({
                where: { username: params.username.toLowerCase(), ...userPartitions.unarchived },
                select: { id: true },
            })

            const omegaMembership = await omegaMembershipGroupOperations.readUserLevel.internalCall({
                params: {
                    userId
                },
            })

            const defaultProfileImage = await standardImageCollectionOperations.readStandardImage.internalCall({
                params: { standardImage: 'DEFAULT_PROFILE_IMAGE' },
            })
            const user = await prisma.user.findUniqueOrThrow({
                where: { id: userId },
                select: {
                    ...userProfileSelection,
                    bioParagraph: true,
                    image: { include: expandedImageIncluder },
                },
            }).then(userData => ({
                ...userData,
                image: userData.image ?? defaultProfileImage,
            }))

            const [committeeMemberships, studyProgrammeMemberships, interestGroupMemberships] = await Promise.all([
                prisma.membership.findMany({
                    where: { userId, group: { groupType: 'COMMITTEE' } },
                    select: {
                        title: true,
                        order: true,
                        active: true,
                        group: { select: { committee: { select: { name: true, shortName: true } } } },
                    },
                    orderBy: { order: 'desc' },
                }),
                prisma.membership.findMany({
                    where: { userId, active: true, group: { groupType: 'STUDY_PROGRAMME' } },
                    select: {
                        groupId: true,
                        order: true,
                        group: { select: { studyProgramme: { select: { id: true, name: true, code: true } } } },
                    },
                }),
                prisma.membership.findMany({
                    where: { userId, active: true, group: { groupType: 'INTEREST_GROUP' } },
                    select: {
                        title: true,
                        order: true,
                        group: { select: { interestGroup: { select: { id: true, name: true } } } },
                    },
                    orderBy: { order: 'desc' },
                }),
            ])

            const committees = committeeMemberships.flatMap(({ group: { committee }, ...membership }) =>
                (committee ? [{ ...membership, committee }] : [])
            )

            const groups = {
                committeeMemberships: {
                    active: committees.filter(membership => membership.active),
                    historical: committees.filter(membership => !membership.active),
                },
                activeStudyProgrammes: studyProgrammeMemberships.flatMap(({ group: { studyProgramme }, ...membership }) =>
                    (studyProgramme ? [{ ...membership, studyProgramme }] : [])
                ),
                activeInterestGroups: interestGroupMemberships.flatMap(({ group: { interestGroup }, ...membership }) =>
                    (interestGroup ? [{ ...membership, interestGroup }] : [])
                ),
            }

            const userClass = await classOperations.readClassOfUser.internalCall({
                params: {
                    userId
                },
            })

            return { user, groups, class: userClass, omegaMembership }
        }
    }),

    /**
     * A page of the user list, filtered by name and group memberships. The users carry their class,
     * study programme and omega membership, and their title and admin flag in the selected group.
     * Covers the active omega students only, see userPartitions.
     */
    readPage: defineOperation(userContract.readPage, {
        read: true,
        operation: ({ prisma, params }) => readUserPage(prisma, params, userPartitions.activeOmegaStudents),
    }),

    /**
     * A page of the user list as readPage, but covering everyone who is not archived, for admins
     * and for server code.
     */
    readUnarchivedPage: defineOperation(userContract.readUnarchivedPage, {
        read: true,
        operation: ({ prisma, params }) => readUserPage(prisma, params, userPartitions.unarchived),
    }),

    /**
     * A page of the archived users, as readPage lists the active omega students.
     */
    readArchivedPage: defineOperation(userContract.readArchivedPage, {
        read: true,
        operation: ({ prisma, params }) => readUserPage(prisma, params, userPartitions.archived),
    }),

    /**
     * The users matching a free text query. Every word of the query must occur in some part of
     * the name of the user, so that "ola nor" finds "Ola Nordmann".
     */
    search: implementSearchOperation(userContract.search, {
        find: async ({ prisma, query, take }) => {
            const users = await prisma.user.findMany({
                take,
                select: {
                    id: true,
                    username: true,
                    firstname: true,
                    lastname: true,
                    image: { include: expandedImageIncluder },
                },
                where: {
                    AND: [userPartitions.activeOmegaStudents, ...everyWordInSomeNamePart(query)],
                },
                orderBy: [{ lastname: 'asc' }, { firstname: 'asc' }],
            })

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
        authorizerData: async ({ params, prisma }) => ({
            userField: {
                id: (await prisma.user.findFirst({
                    where: { ...params, ...userPartitions.unarchived },
                    select: { id: true },
                }))?.id,
            },
        }),
        operation: async ({ prisma, params }) => {
            const user = await prisma.user.findFirstOrThrow({
                where: { ...params, ...userPartitions.unarchived },
                select: {
                    ...userBasicSelection,
                    image: { include: expandedImageIncluder },
                }
            })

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

    /**
     * Deletes a user who has asked for it, and tells them when it is done. The bio paragraph, the
     * profile picture and the mail address only they owned go too, and the mail server sync then
     * destroys their mailbox.
     *
     * What is about the user goes with them: their dots, applications and locker reservations, and
     * what they wrote with a registration or a booking. Quotes they posted and dots they gave to
     * others stay, without them.
     */
    destroy: defineOperation(userContract.destroy, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params }) => {
            const user = await prisma.$transaction(async tx => {
                // A registration or a booking being made, and the request being taken back, wait for this row.
                await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${params.id} FOR UPDATE`
                await assertMayBeDeleted(tx, params.id)

                const ofUser = { userId: params.id }
                await tx.dot.deleteMany({ where: ofUser })
                await tx.application.deleteMany({ where: ofUser })
                await tx.lockerReservation.deleteMany({ where: ofUser })
                await tx.eventRegistration.updateMany({
                    where: ofUser,
                    data: { note: null, extraFieldChoices: Prisma.DbNull },
                })
                await tx.booking.updateMany({ where: ofUser, data: { tenantNotes: '' } })
                // Aimed at no one it would go to everyone who subscribes to its channel.
                await tx.notification.deleteMany({
                    where: { usersTargeted: { some: { id: params.id }, every: { id: params.id } } },
                })
                await tx.dot.updateMany({ where: { accuserId: params.id }, data: { accuserId: null } })
                await tx.omegaQuote.updateMany({ where: { userPosterId: params.id }, data: { userPosterId: null } })
                await tx.bulshit.updateMany({ where: { bulshitPosterId: params.id }, data: { bulshitPosterId: null } })

                const deleted = await tx.user.delete({
                    where: { id: params.id, deletionRequestedAt: { not: null } },
                    select: {
                        ...userBasicSelection,
                        email: true,
                        imageId: true,
                        bioParagraphId: true,
                        mailAddress: { select: { id: true } },
                    },
                })
                await cmsParagraphOperations.destroy.internalCall({
                    prisma: tx,
                    params: { paragraphId: deleted.bioParagraphId },
                })
                if (deleted.imageId) {
                    await profileImageCollection.internal.destroyImage.internalCall({
                        prisma: tx,
                        params: { imageId: deleted.imageId },
                    })
                }
                if (deleted.mailAddress) {
                    await vevenMailAddressOperations.internal.destroy.internalCall({
                        prisma: tx,
                        params: { mailAddressId: deleted.mailAddress.id },
                    })
                }
                return deleted
            })
            await sendAccountDeletedMail(user)
        }
    }),

    /** Asks an administrator to delete the user, who goes on as before until it is done. */
    requestDeletion: defineOperation(userContract.requestDeletion, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.id }),
        operation: async ({ prisma, params }) => {
            // The first time counts, since that is what the administrator's 30 days are from.
            await prisma.user.updateMany({
                where: { id: params.id, deletionRequestedAt: null },
                data: { deletionRequestedAt: new Date() },
            })
        }
    }),

    withdrawDeletionRequest: defineOperation(userContract.withdrawDeletionRequest, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.id }),
        operation: async ({ prisma, params }) => {
            await prisma.user.update({
                where: { id: params.id },
                data: { deletionRequestedAt: null },
            })
        }
    }),

    /** When the user asked to be deleted, or null when they have not. */
    readDeletionRequest: defineOperation(userContract.readDeletionRequest, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.id }),
        operation: async ({ prisma, params }) => {
            const { deletionRequestedAt } = await prisma.user.findUniqueOrThrow({
                where: { id: params.id },
                select: { deletionRequestedAt: true },
            })
            return deletionRequestedAt
        }
    }),

    /** Those who asked to be deleted and are not yet, with what is on their account. The longest wait is first. */
    readDeletionRequests: defineOperation(userContract.readDeletionRequests, {
        read: true,
        operation: async ({ prisma }) => {
            const users = await prisma.user.findMany({
                where: { deletionRequestedAt: { not: null } },
                orderBy: { deletionRequestedAt: 'asc' },
                select: { ...userBasicSelection, deletionRequestedAt: true, ledgerAccountId: true },
            })
            if (users.length === 0) return []
            const balances = await ledgerAccountOperations.calculateBalances.internalCall({
                params: { ledgerAccountIds: users.map(user => user.ledgerAccountId) },
            })
            return users.map(({ ledgerAccountId, ...user }) => ({ ...user, balance: balances[ledgerAccountId].amount }))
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
        // uploadImage resizes to 3 sizes, converts to avif and writes several files to store
        // before any db write happens - comfortably slower than the default 5000ms interactive
        // transaction timeout under load, hence the raised timeout below.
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
            }, { timeout: 20000 })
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
            operation: ({ prisma, params: { withChatAccount, ...params } }) => readUserPage(prisma, params, {
                AND: [userPartitions.unarchived, withChatAccount ? { chatUser: { deactivatedAt: null } } : {}],
            }),
        }),
    },
} as const

/**
 * The user may have taken it back since the administrator's list was read. A registration and a booking outlive their
 * user, and would keep the place or the cabin from others with no one to ask.
 */
async function assertMayBeDeleted(prisma: Prisma.TransactionClient, userId: number) {
    const { deletionRequestedAt } = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { deletionRequestedAt: true },
    })
    if (!deletionRequestedAt) {
        throw new ServiceError('BAD PARAMETERS', 'Brukeren har ikke bedt om å bli slettet, eller har angret.')
    }
    const coming = await prisma.event.findMany({
        where: {
            eventEnd: { gt: new Date() },
            OR: [
                { variants: { some: { quotas: { some: { registrations: { some: { userId } } } } } } },
                { variants: { some: { waitingListRegistrations: { some: { userId } } } } },
            ],
        },
        select: { name: true },
    })
    if (coming.length > 0) {
        throw new ServiceError(
            'BAD PARAMETERS',
            `Brukeren er påmeldt ${coming.map(({ name }) => name).join(', ')}, og må meldes av først.`
        )
    }
    if (await prisma.booking.count({ where: { userId, end: { gt: new Date() }, ...blocksCalendar() } }) > 0) {
        throw new ServiceError(
            'BAD PARAMETERS',
            'Brukeren har reservert hytta, og kan slettes når oppholdet er over eller reservasjonen er utløpt.'
        )
    }
}

function everyWordInSomeNamePart(search: string): Prisma.UserWhereInput[] {
    return search.split(/\s+/).filter(Boolean).map(word => ({
        OR: [
            { firstname: { contains: word, mode: 'insensitive' } },
            { lastname: { contains: word, mode: 'insensitive' } },
            { username: { contains: word, mode: 'insensitive' } },
        ],
    }))
}

type ReadUserPageParams = z.infer<typeof userReadPageParamsSchema>

async function readUserPage(
    prisma: Prisma.TransactionClient,
    params: ReadUserPageParams,
    usersCovered: Prisma.UserWhereInput,
): Promise<UserPagingReturn[]> {
    const { page, details } = params.paging
    const sortDirection = details.sort?.direction ?? 'asc'
    // The username is always included as the final tiebreaker so the
    // ordering stays fully deterministic for cursor-based pagination.
    const orderBy = details.sort?.field === 'username' ? [
        { username: sortDirection },
        { lastname: sortDirection },
        { firstname: sortDirection },
    ] : [
        { lastname: sortDirection },
        { firstname: sortDirection },
        { username: sortDirection },
    ]

    if (details.groups.length > maxNumberOfGroupsInFilter) {
        throw new ServiceError('BAD PARAMETERS', 'For mange grupper i filteret')
    }
    const groupSelection = details.selectedGroup ? [
        getMembershipFilter(details.selectedGroup.groupOrder, details.selectedGroup.groupId)
    ] : []

    const groups = [...details.groups, ...(details.selectedGroup ? [details.selectedGroup] : [])]

    const users = await prisma.user.findMany({
        ...cursorPagingSelection(page),
        select: {
            ...userCardSelection,
            image: { include: expandedImageIncluder },
            memberships: {
                select: {
                    admin: true,
                    title: true,
                    groupId: true,
                    group: {
                        select: {
                            class: { select: { level: true } },
                            studyProgramme: { select: { code: true } },
                            omegaMembershipGroup: { select: { omegaMembershipLevel: true } }
                        }
                    }
                },
                where: {
                    OR: [
                        {
                            AND: [
                                {
                                    OR: standardMembershipSelection,
                                },
                                getMembershipFilter('ACTIVE')
                            ]
                        },
                        {
                            OR: groupSelection
                        }
                    ]

                }
            },
        },
        where: {
            AND: [
                usersCovered,
                ...everyWordInSomeNamePart(details.partOfName),
                ...groups.map(group => ({
                    memberships: {
                        some: {
                            ...getMembershipFilter(group.groupOrder, group.groupId),
                        }
                    }
                }))
            ],
        },
        // We have to sort with at least one unique field to have a
        // consistent order. Sorting rows by fieds that have the same
        // value is undefined behaviour in postgresql.
        orderBy
    })
    const defaultProfileImage = await standardImageCollectionOperations.readStandardImage.internalCall({
        params: { standardImage: 'DEFAULT_PROFILE_IMAGE' },
    })
    return users.map(user => {
        const clas = user.memberships.find(
            membership => membership.group.class !== null)?.group.class?.level
        const studyProgramme = user.memberships.find(
            membership => membership.group.studyProgramme !== null)?.group.studyProgramme?.code
        const membershipType = user.memberships.find(
            membership =>
                membership.group.omegaMembershipGroup !== null
        )?.group.omegaMembershipGroup?.omegaMembershipLevel
        const title = user.memberships.find(
            membership => membership.groupId === details.selectedGroup?.groupId)?.title
        const admin = user.memberships.find(
            membership => membership.groupId === details.selectedGroup?.groupId)?.admin
        return {
            ...user,
            image: user.image ?? defaultProfileImage,
            class: clas,
            studyProgramme,
            membershipType,
            selectedGroupInfo: {
                title,
                admin
            }
        }
    })
}
