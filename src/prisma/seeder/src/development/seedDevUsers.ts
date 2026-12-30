import { hashAndEncryptPassword } from '@/auth/passwordHash'
import { userOperations } from '@/services/users/operations'
import { standardStoreFiles } from '@/lib/standardStore/files'
import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { Admission, OmegaMembershipLevel } from '@/prisma-generated-pn-types'
import { v4 as uuid } from 'uuid'
import { randomInt } from 'crypto'
import type { PrismaClient } from '@/prisma-generated-pn-client'

const allAdmissions = Object.values(Admission)

/**
 * Which omega membership a dev user is seeded into, and the admission trials that go with it.
 *
 * The two have to agree, since that is the invariant the rest of the system upholds: a sysken is
 * someone who has sat every trial, and anyone who has sat every trial is made a sysken. So only a
 * soelle is given part of the set - never all of it - and den gemene hob none at all, having never
 * been let in to start.
 *
 * It is derived from the user's position rather than drawn at random so that re-seeding puts every
 * user back exactly where they were.
 */
function omegaStandingOf(index: number): { level: OmegaMembershipLevel, trials: Admission[] } {
    switch (index % 3) {
        case 0:
            return { level: OmegaMembershipLevel.DEN_GEMENE_HOB, trials: [] }
        case 1:
            return {
                level: OmegaMembershipLevel.SOELLE,
                trials: allAdmissions.slice(0, index % allAdmissions.length),
            }
        default:
            return { level: OmegaMembershipLevel.SYSKEN, trials: allAdmissions }
    }
}

export const seedDevUsers = defineSeedOperation(async (prisma: PrismaClient) => {
    const {
        AdmissionTrial, Class, CmsParagraph, Committee, Credentials, Flair, LedgerAccount,
        Membership, OmegaMembershipGroup, OmegaOrder, StudyProgramme, User,
    } = prisma8Of(prisma).orm.public

    const firstNames = [
        'Anne', 'Johan', 'Pål', 'Lars', 'Lasse', 'Leo', 'Noa',
        'Trude', 'Andreas', 'Nora', 'Knut', 'Anne', 'Sara',
        'Frikk', 'Merete', 'Klara', 'Britt Helen', 'Fiola',
        'Mika', 'Helle', 'Jesper',
    ]
    const devProfileImages = Object.entries(standardStoreFiles.devProfileImage)

    const passwordHash = await hashAndEncryptPassword('password')

    const { order } = await OmegaOrder.orderBy(omegaOrder => omegaOrder.order.desc()).firstOrThrow()

    const omegaMembershipGroups = await OmegaMembershipGroup.select('groupId', 'omegaMembershipLevel').all()
    const omegaGroupIdOf = (level: OmegaMembershipLevel) => omegaMembershipGroups
        .find(group => group.omegaMembershipLevel === level)!.groupId
    const syskenGroupId = omegaGroupIdOf(OmegaMembershipLevel.SYSKEN)

    const allStudyProgrammes = await StudyProgramme.select('groupId').all()
    const allCommittees = await Committee.select('groupId').all()
    const allClasses = await Class.select('groupId').all()
    const allFlairs = await Flair.select('id').all()

    const devUserSpecs = firstNames.flatMap((firstName, i) => devProfileImages.map(([lastName, devProfileImage], j) => ({
        firstName,
        lastName,
        devProfileImage,
        email: uuid(),
        username: `${firstName}${lastName}${i + 1}${j}`
            .toLowerCase()
            .replace(/å/g, 'aa') // special cases for norwegian letters
            .replace(/æ/g, 'ae')
            .replace(/ø/g, 'oe')
            .normalize('NFD') // decompose into letter + diacritics, i.e. 'é' -> 'e´'
            .replace(/[^a-zA-Z0-9]/g, ''), // only keep ASCII alphanumeric characters
    })))

    const existingUsers = await User
        .where(({ username }) => username.in(devUserSpecs.map(spec => spec.username)))
        .select('id', 'username')
        .all()
    const existingUsernames = new Set(existingUsers.map(user => user.username))
    const newDevUserSpecs = devUserSpecs.filter(spec => !existingUsernames.has(spec.username))

    // createAll can't create relations, so the bio paragraphs are made up front - named after the user
    // they are for, since the order it returns rows in is not guaranteed.
    const bioParagraphs = await CmsParagraph
        .select('id', 'name')
        .createAll(newDevUserSpecs.map(spec => ({ name: `userBio-${spec.username}` })))
    const bioParagraphIdByName = new Map(bioParagraphs.map(paragraph => [paragraph.name, paragraph.id]))

    const newLedgerAccounts = await LedgerAccount
        .select('id')
        .createAll(newDevUserSpecs.map(() => ({ type: 'USER' })))

    const createdUsers = await User.select('id', 'username').createAll(newDevUserSpecs.map((spec, index) => ({
        firstname: spec.firstName,
        lastname: spec.lastName,
        email: spec.email,
        username: spec.username,
        studentCard: `${spec.username}s studentkort`,
        acceptedTerms: new Date(),
        bioParagraphId: bioParagraphIdByName.get(`userBio-${spec.username}`)!,
        ledgerAccountId: newLedgerAccounts[index].id,
    })))

    const userIdByUsername = new Map([
        ...existingUsers.map(user => [user.username, user.id] as const),
        ...createdUsers.map(user => [user.username, user.id] as const),
    ])

    await Credentials.createAndCount(newDevUserSpecs.map(spec => ({
        userId: userIdByUsername.get(spec.username)!,
        username: spec.username,
        email: spec.email,
        passwordHash,
    })))

    // Profile images can't be batched in one write - each upload resizes to several
    // sizes, converts to avif and writes files to the store before any db write happens,
    // so this stays the slow part. Batched (rather than one big Promise.all) so the cpu
    // and db connection pool aren't overloaded from too many uploads running at once.
    // Only uploaded the first time this dev user is created - re-seeding must not upload
    // (and immediately destroy) a fresh profile image on every run.
    const profileImageJobs = newDevUserSpecs
        .filter(() => Math.random() < 0.10)
        .map(spec => async () => userOperations.updateProfileImage.internalCall({
            params: { username: spec.username },
            data: await spec.devProfileImage.imageUploadData({
                name: spec.lastName,
                alt: `Bilde av ${spec.lastName}`,
            }),
        }))

    const imageUploadBatchSize = 8
    for (let i = 0; i < profileImageJobs.length; i += imageUploadBatchSize) {
        await Promise.all(profileImageJobs.slice(i, i + imageUploadBatchSize).map(job => job()))
    }

    // Only the omega membership follows from the user's place in the list - the rest are random, so
    // they are handed out once, when the user is created. Re-rolling them on every seed would give
    // the existing dev users a new study programme, class and committee on each dev restart.
    const memberships = devUserSpecs.flatMap((spec, index) => {
        const userId = userIdByUsername.get(spec.username)!
        const omegaMembership = membershipOf(userId, omegaGroupIdOf(omegaStandingOf(index).level))

        if (existingUsernames.has(spec.username)) return [omegaMembership]

        const specMemberships = [
            omegaMembership,
            membershipOf(userId, allStudyProgrammes[randomInt(allStudyProgrammes.length)].groupId),
            membershipOf(userId, allClasses[randomInt(allClasses.length)].groupId),
        ]

        if (Math.random() > 0.8) {
            specMemberships.push(membershipOf(userId, allCommittees[randomInt(allCommittees.length)].groupId))
        }

        return specMemberships
    })

    // A user seeded before may sit at a different level this time round, and skipping duplicates would
    // leave them holding both memberships - and whichever trials went with the old one. Clearing the
    // pair out first is what keeps a re-seed from inventing a state the system says cannot exist.
    const devUserIds = devUserSpecs.map(spec => userIdByUsername.get(spec.username)!)

    await removeOmegaMemberships(devUserIds)
    await AdmissionTrial.where(({ userId }) => userId.in(devUserIds)).deleteAndCount()

    await Membership.createAndCount(memberships, { onConflict: 'skip' })

    await AdmissionTrial.createAndCount(
        devUserSpecs.flatMap((spec, index) => omegaStandingOf(index).trials.map(admission => ({
            userId: userIdByUsername.get(spec.username)!,
            admission,
        }))),
        { onConflict: 'skip' },
    )

    // Flairs are random too, so only new users get one - see the memberships above.
    await Promise.all(newDevUserSpecs
        .filter(() => Math.random() < 0.05)
        .map(spec => orNotFound(Flair
            .whereUnique({ id: allFlairs[randomInt(allFlairs.length)].id })
            .select('id')
            .updateFirst({ user: users => users.connect({ id: userIdByUsername.get(spec.username)! }) }))))

    const existingHarambe = await User.where({ email: 'harambe@harambesen.io' }).select('id').first()

    const harambe = existingHarambe ?? await User.select('id').create({
        firstname: 'Harambe',
        lastname: 'Harambesen',
        email: 'harambe@harambesen.io',
        mobile: '12345678',
        username: 'harambe',
        bioParagraph: paragraph => paragraph.create({
            contentMd: 'Harambe did nothing wrong',
            contentHtml: '<p>Harambe did nothing wrong</p>',
        }),
        studentCard: 'harambeCard',
        credentials: credentials => credentials.create({ passwordHash }),
        ledgerAccount: account => account.create({ type: 'USER' }),
        emailVerified: new Date(),
        acceptedTerms: new Date(),
    })

    if (!existingHarambe) {
        await userOperations.updateProfileImage.internalCall({
            params: { username: 'harambe' },
            data: await standardStoreFiles.harambe.imageUploadData({ name: 'Harambe', alt: 'Bilde av Harambe' }),
        })
    }

    const studyProgrammeMTTK = await StudyProgramme.where({ code: 'MTTK' }).select('groupId').firstOrThrow()
    const harambecom = await Committee.where({ shortName: 'harcom' }).select('groupId').firstOrThrow()

    const existingVever = await User.where({ email: 'vever@vevcom.com' }).select('id').first()

    const vever = existingVever ?? await User.select('id').create({
        firstname: 'Vever',
        lastname: 'Vevsen',
        email: 'vever@vevcom.com',
        mobile: '98765432',
        username: 'vever',
        bioParagraph: paragraph => paragraph.create({}),
        studentCard: 'vever',
        credentials: credentials => credentials.create({ passwordHash }),
        ledgerAccount: account => account.create({ type: 'USER' }),
        emailVerified: new Date(),
        acceptedTerms: new Date(),
    })

    // Either of them may sit at another level by now, and skipping duplicates would leave that
    // membership standing beside the sysken one they are given here.
    await removeOmegaMemberships([harambe.id, vever.id])

    await Membership.createAndCount([
        membershipOf(harambe.id, syskenGroupId),
        membershipOf(harambe.id, studyProgrammeMTTK.groupId),
        membershipOf(harambe.id, harambecom.groupId),
        membershipOf(vever.id, syskenGroupId),
        membershipOf(vever.id, studyProgrammeMTTK.groupId),
    ], { onConflict: 'skip' })

    // Both are seeded as syskens, so both have to have sat every trial.
    await AdmissionTrial.createAndCount(
        [harambe.id, vever.id].flatMap(userId => allAdmissions.map(admission => ({ userId, admission }))),
        { onConflict: 'skip' },
    )

    function membershipOf(userId: number, groupId: number) {
        return { groupId, userId, admin: false, active: true, order }
    }

    async function removeOmegaMemberships(userIds: number[]) {
        await Membership
            .where(({ userId }) => userId.in(userIds))
            .where(({ group }) => group.some({ groupType: 'OMEGA_MEMBERSHIP_GROUP' }))
            .deleteAndCount()
    }
})
