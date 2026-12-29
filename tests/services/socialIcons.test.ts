import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { companyOperations } from '@/services/careers/companies/operations'
import { careersFrontpageOperations } from '@/services/careers/frontpage/operations'
import { frontpageOperations } from '@/services/frontpage/operations'
import { committeeOperations } from '@/services/groups/committees/operations'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { userOperations } from '@/services/users/operations'
import { socialPlatforms, writtenSocialInputMaxLength } from '@/services/socialIcons/constants'
import { ownedSocialIcons } from '@/services/socialIcons/ownedSocialIcons'
import { socialIconsLib } from '@/services/socialIcons/lib'
import { socialIconsDataFieldSchemas } from '@/services/socialIcons/schemas'
import { beforeEach, describe, expect, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { SocialInputs, SocialPlatform } from '@/services/socialIcons/types'
import type { Permission } from '@/prisma-generated-pn-types'

const visitor = Session.fromJsObject({ user: null, permissions: [], memberships: [] })
const admin = Session.fromJsObject({ user: null, permissions: ['FRONTPAGE_ADMIN'], memberships: [] })

const none = ownedSocialIcons(null)

const stored = (platform: SocialPlatform, written: string | null) =>
    socialIconsDataFieldSchemas.shape[platform].safeParse(written)
const linkOf = (platform: SocialPlatform, written: string) => socialPlatforms[platform].link(written)

describe('what is stored of a social platform', () => {
    test.each([
        ['x', 'OmegaVevcom', 'https://x.com/OmegaVevcom'],
        ['facebook', 'SctOmegaBroderskab', 'https://www.facebook.com/SctOmegaBroderskab'],
        ['facebook', '1000123', 'https://www.facebook.com/profile.php?id=1000123'],
        ['facebook', 'groups/2019538734955', 'https://www.facebook.com/groups/2019538734955'],
        ['facebook', 'people/Ola-Nordmann/61550000', 'https://www.facebook.com/people/Ola-Nordmann/61550000'],
        ['instagram', 'sct.omega_', 'https://www.instagram.com/sct.omega_'],
        ['linkedin', 'in/pål-ødegård-1a2b', 'https://www.linkedin.com/in/pål-ødegård-1a2b'],
        ['linkedin', 'company/contactor-ntnu', 'https://www.linkedin.com/company/contactor-ntnu'],
        ['github', 'vevcom', 'https://github.com/vevcom'],
        ['strava', 'athletes/123456', 'https://www.strava.com/athletes/123456'],
        ['strava', 'clubs/omega-loping', 'https://www.strava.com/clubs/omega-loping'],
    ] as const)('on %s is %s, also taken out of the address it leads to', (platform, input, link) => {
        expect(linkOf(platform, input)).toBe(link)
        for (const written of [input, link, new URL(link).href, link.replace('https://', '')]) {
            expect(stored(platform, written).data).toBe(input)
        }
    })

    test.each([
        ['instagram', ' @sctomega ', 'sctomega'],
        ['instagram', 'https://instagram.com/sctomega/?igsh=abc123#top', 'sctomega'],
        ['instagram', 'HTTP://INSTAGRAM.COM/SctOmega', 'SctOmega'],
        ['x', 'https://mobile.twitter.com/OmegaVevcom?s=21', 'OmegaVevcom'],
        ['linkedin', 'https://no.linkedin.com/in/ola?lipi=urn%3Ali%3Apage%3Ad_flagship3', 'in/ola'],
        ['facebook', 'https://m.facebook.com/profile.php?id=1000123&sk=about', '1000123'],
        ['facebook', 'https://facebook.com/1000123', '1000123'],
        ['x', 'https://x.com/@OmegaVevcom', 'OmegaVevcom'],
    ] as const)('on %s is read out of what a user pastes: %s', (platform, written, input) => {
        expect(stored(platform, written).data).toBe(input)
    })

    test.each([
        ['instagram', 'https://example.com/sctomega'],
        ['instagram', 'https://github.com/sctomega'],
        ['instagram', 'https://instagram.com.example.com/sctomega'],
        ['instagram', 'https://instagram.com@example.com/sctomega'],
        ['instagram', 'https://l.instagram.com/?u=sctomega'],
        ['instagram', 'https://instagram.com/'],
        ['instagram', 'instagram.com'],
        ['instagram', 'https://instagram.com/p/abc123'],
        ['instagram', 'https://instagram.com/%E0%A4%A'],
        ['instagram', '..'],
        ['instagram', '../sctomega'],
        ['instagram', 'sct omega'],
        // eslint-disable-next-line no-script-url
        ['instagram', 'javascript:alert(1)'],
        ['facebook', 'https://www.facebook.com/l.php?u=https://example.com'],
        ['facebook', 'https://www.facebook.com/profile.php'],
        ['facebook', 'profile.php'],
        ['facebook', 'https://www.facebook.com/photo/?fbid=123'],
        ['facebook', 'https://www.facebook.com/L.PHP?u=https://example.com'],
        ['linkedin', 'https://www.linkedin.com/redir/redirect?url=in/ola'],
        ['linkedin', 'ola-nordmann'],
        ['linkedin', 'in/ola?url=https://example.com'],
        ['github', 'https://github.com/vevcom/omegaweb-next'],
        ['strava', '123456'],
        ['x', 'enaltforlangtnavn'],
    ] as const)('on %s is not %s', (platform, written) => {
        const { name, example } = socialPlatforms[platform]
        expect(stored(platform, written).error?.issues.map(issue => issue.message))
            .toEqual([`Skriv for eksempel ${example}, eller lim inn adressen til siden på ${name}`])
    })

    test('is read by its link alone, also where the link has more in front of it', () => {
        const platform = { ...socialPlatforms.x, link: (input: string) => `https://example.com/add/@${input}` }
        const pasted = 'https://www.example.com/add/@ola?share=1'
        expect(socialIconsLib.readInput({ ...platform, otherHosts: [] }, pasted)).toBe('ola')
    })

    test('is not looked for in more text than an address has', () => {
        const longest = `https://x.com/ola?${'a'.repeat(writtenSocialInputMaxLength)}`.slice(0, writtenSocialInputMaxLength)
        expect(stored('x', longest).data).toBe('ola')
        expect(stored('x', `${longest}a`).success).toBe(false)
    })

    test.each(Object.values(socialPlatforms))('on $field may be the example a user is given', ({ field, example }) => {
        expect(stored(field, example).data).toBe(example)
    })

    test.each(['', '   ', null])('is nothing for an emptied field, as %j', written => {
        expect(stored('instagram', written)).toMatchObject({ success: true, data: null })
    })
})

describe('the social icons of the footer', () => {
    beforeEach(async () => {
        await prisma.socialIcons.deleteMany()
    })

    const read = () => frontpageOperations.socialIcons.read({ session: visitor })
    const github = 'vevcom'
    const githubAlone = {
        links: [{ platform: 'github', name: 'GitHub', link: 'https://github.com/vevcom' }],
        inputs: { ...none.inputs, github },
    }

    test('have no links and are not made by a read where there is no row', async () => {
        expect(await read()).toEqual(none)
        expect(await prisma.socialIcons.count()).toBe(0)
    })

    test('are saved by an administrator of the frontpage alone, and read by anyone', async () => {
        await expect(frontpageOperations.socialIcons.update({ data: { github }, session: visitor }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        expect(await read()).toEqual(none)

        await frontpageOperations.socialIcons.update({ data: { github }, session: admin })
        expect(await read()).toEqual(githubAlone)
    })

    test('keep a link the save leaves out, and lose one it empties', async () => {
        const facebook = 'SctOmegaBroderskab'
        await frontpageOperations.socialIcons.update({ data: { github, facebook }, session: admin })
        await frontpageOperations.socialIcons.update({ data: { facebook: '' }, session: admin })

        expect(await read()).toEqual(githubAlone)
        expect(await prisma.socialIcons.count()).toBe(1)
    })

    test('make no link of something stored that the platform does not take', async () => {
        await prisma.socialIcons.create({ data: { special: 'FRONTPAGE_FOOTER', github, x: '../redirect?to=example.com' } })
        expect((await read()).links).toEqual(githubAlone.links)
    })

    test('are one row after several first saves at once', async () => {
        await Promise.all(Array.from({ length: 5 }, () => (
            frontpageOperations.socialIcons.update({ data: { github }, session: admin })
        )))
        expect(await prisma.socialIcons.count()).toBe(1)
    })
})

describe('the social icons of the career footer', () => {
    test('are saved by those who edit the career site, apart from those of the frontpage', async () => {
        await prisma.socialIcons.deleteMany()
        const linkedin = 'company/contactor-ntnu'
        const save = (permission: Permission) => careersFrontpageOperations.socialIcons.update({
            data: { linkedin },
            session: Session.fromJsObject({ user: null, permissions: [permission], memberships: [] }),
        })
        await expect(save('FRONTPAGE_ADMIN')).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        expect(await prisma.socialIcons.count()).toBe(0)

        await save('JOBAD_ADMIN')
        await save('COMMITTEE_ADMIN')
        expect(await careersFrontpageOperations.socialIcons.read({ session: visitor }))
            .toEqual(ownedSocialIcons({ ...none.inputs, linkedin }))
        expect(await frontpageOperations.socialIcons.read({ session: visitor })).toEqual(none)
    })
})

describe('the social icons of a user', () => {
    const instagram = 'ola'
    const instagramAlone = ownedSocialIcons({ ...none.inputs, instagram })
    const sessionOf = (user: Awaited<ReturnType<typeof createUser>>, permissions: Permission[] = []) =>
        Session.fromJsObject({ user, permissions, memberships: [] })
    const iconsOf = async (username: string) =>
        (await userOperations.readProfile.internalCall({ params: { username } })).user.socialIcons

    test('are saved by the user and by an administrator of users, and by nobody else', async () => {
        const [owner, other] = [await createUser('iconsowner'), await createUser('iconsother')]
        const save = (session: AnySession, input: string) =>
            userOperations.updateSocialIcons({
                implementationParams: { userId: owner.id }, data: { instagram: input }, session,
            })
        expect(await iconsOf(owner.username)).toEqual(none)

        await expect(save(sessionOf(other, ['USERS_USE']), instagram))
            .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        await expect(save(visitor, instagram)).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        expect(await iconsOf(owner.username)).toEqual(none)

        await save(sessionOf(owner), instagram)
        expect(await iconsOf(owner.username)).toEqual(instagramAlone)
        await save(sessionOf(other, ['USERS_ADMIN']), '')
        expect(await iconsOf(owner.username)).toEqual(none)
        expect(await iconsOf(other.username)).toEqual(none)
    })

    test('go with the user, and leave those of others', async () => {
        const [leaving, staying] = [await createUser('iconsleaving'), await createUser('iconsstaying')]
        for (const user of [leaving, staying]) {
            await userOperations.updateSocialIcons({
                implementationParams: { userId: user.id }, data: { instagram }, session: sessionOf(user),
            })
        }

        await userOperations.destroy.internalCall({ params: { id: leaving.id } })

        expect(await prisma.socialIcons.findMany({
            where: { userId: { in: [leaving.id, staying.id] } }, select: { userId: true },
        })).toEqual([{ userId: staying.id }])
    })
})

describe('the social icons of a committee', () => {
    const icons = ownedSocialIcons({ ...none.inputs, instagram: 'vevcom' })
    const createCommittee = (shortName: string) =>
        committeeOperations.create.internalCall({ data: { name: shortName, shortName } })
    const iconsOf = async (id: number) =>
        (await committeeOperations.read.internalCall({ params: { id } })).socialIcons
    const save = (committeeId: number, session: AnySession, data: SocialInputs = icons.inputs) =>
        committeeOperations.updateSocialIcons({ implementationParams: { committeeId }, data, session })

    test('are saved by its admins and by the administrators of committees, until it is pensioned', async () => {
        const [committee, other] = [await createCommittee('ikoner'), await createCommittee('andreikoner')]
        const user = await createUser('iconsmember')
        const membershipIn = (groupId: number, isAdmin: boolean) => Session.fromJsObject({
            user, permissions: ['COMMITTEE_USE'], memberships: [{ groupId, order: 107, active: true, admin: isAdmin }],
        })
        const committeeAdmin = Session.fromJsObject({ user, permissions: ['COMMITTEE_ADMIN'], memberships: [] })
        await expect(save(committee.id, membershipIn(committee.groupId, false)))
            .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        await expect(save(committee.id, membershipIn(other.groupId, true)))
            .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        expect(await iconsOf(committee.id)).toEqual(none)

        await save(committee.id, membershipIn(committee.groupId, true))
        expect(await iconsOf(committee.id)).toEqual(icons)
        expect(await iconsOf(other.id)).toEqual(none)
        await save(other.id, committeeAdmin)
        expect(await iconsOf(other.id)).toEqual(icons)

        await prisma.group.update({ where: { id: other.groupId }, data: { pensioned: true } })
        for (const session of [committeeAdmin, membershipIn(other.groupId, true)]) {
            await expect(save(other.id, session, none.inputs)).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        }
        expect(await iconsOf(other.id)).toEqual(icons)
    })

    test('go with the committee, and leave those of others', async () => {
        const [leaving, staying] = [await createCommittee('ikonerut'), await createCommittee('ikonerbli')]
        const committeeAdmin = Session.fromJsObject({ user: null, permissions: ['COMMITTEE_ADMIN'], memberships: [] })
        await save(leaving.id, committeeAdmin)
        await save(staying.id, committeeAdmin)

        await committeeOperations.destroy.internalCall({ params: { id: leaving.id } })

        expect(await prisma.socialIcons.findMany({
            where: { committeeId: { in: [leaving.id, staying.id] } }, select: { committeeId: true },
        })).toEqual([{ committeeId: staying.id }])
    })
})

describe('the social icons of an interest group', () => {
    const icons = ownedSocialIcons({ ...none.inputs, instagram: 'omegabasket' })
    const createGroup = (name: string) => interestGroupOperations.create.internalCall({ data: { name } })
    const iconsOf = async (id: number) => (await interestGroupOperations.readMany.internalCall({}))
        .find(interestGroup => interestGroup.id === id)?.socialIcons
    const save = (interestGroupId: number, session: AnySession, data: SocialInputs = icons.inputs) =>
        interestGroupOperations.updateSocialIcons({ implementationParams: { interestGroupId }, data, session })

    test('are saved by its admins and by the administrators of interest groups, until it is pensioned', async () => {
        const [interestGroup, other] = [await createGroup('Ikongruppen'), await createGroup('Andre ikoner')]
        const user = await createUser('iconsinterested')
        const membershipIn = (groupId: number, isAdmin: boolean) => Session.fromJsObject({
            user, permissions: ['INTEREST_GROUP_USE'], memberships: [{ groupId, order: 107, active: true, admin: isAdmin }],
        })
        const interestGroupAdmin = Session.fromJsObject({ user, permissions: ['INTEREST_GROUP_ADMIN'], memberships: [] })
        for (const session of [membershipIn(interestGroup.groupId, false), membershipIn(other.groupId, true)]) {
            await expect(save(interestGroup.id, session)).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        }
        expect(await iconsOf(interestGroup.id)).toEqual(none)

        await save(interestGroup.id, membershipIn(interestGroup.groupId, true))
        expect(await iconsOf(interestGroup.id)).toEqual(icons)
        expect(await iconsOf(other.id)).toEqual(none)
        await save(other.id, interestGroupAdmin)
        expect(await iconsOf(other.id)).toEqual(icons)

        await prisma.group.update({ where: { id: other.groupId }, data: { pensioned: true } })
        for (const session of [interestGroupAdmin, membershipIn(other.groupId, true)]) {
            await expect(save(other.id, session, none.inputs)).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        }
        expect(await iconsOf(other.id)).toEqual(icons)
    })

    test('go with the group, and leave those of others', async () => {
        const [leaving, staying] = [await createGroup('Ikoner ut'), await createGroup('Ikoner blir')]
        const session = Session.fromJsObject({ user: null, permissions: ['INTEREST_GROUP_ADMIN'], memberships: [] })
        await save(leaving.id, session)
        await save(staying.id, session)

        await interestGroupOperations.destroy.internalCall({ params: { id: leaving.id } })

        expect(await prisma.socialIcons.findMany({
            where: { interestGroupId: { in: [leaving.id, staying.id] } }, select: { interestGroupId: true },
        })).toEqual([{ interestGroupId: staying.id }])
    })
})

describe('the social icons of a company', () => {
    const icons = ownedSocialIcons({ ...none.inputs, linkedin: 'company/ikonbedriften' })
    const createCompany = (name: string) => prisma.company.create({ data: { name, description: '' } })
    const iconsOf = async (id: number) => (await companyOperations.read.internalCall({ params: { id } })).socialIcons
    const save = (companyId: number, session: AnySession, data: SocialInputs = icons.inputs) =>
        companyOperations.updateSocialIcons({ implementationParams: { companyId }, data, session })

    test('are saved by its admins and by the administrators of companies, and by nobody else', async () => {
        const [company, other] = [await createCompany('Ikonbedriften AS'), await createCompany('Andre Ikoner AS')]
        const companyUserOf = ({ id, name }: typeof company, isAdmin: boolean) => Session.fromJsObject({
            user: null,
            companyUser: {
                id: 1,
                email: 'kari@example.com',
                firstname: 'Kari',
                lastname: 'Nordmann',
                admin: isAdmin,
                company: { id, name },
            },
            permissions: [],
            memberships: [],
        })
        const student = Session.fromJsObject({
            user: await createUser('iconsstudent'), permissions: ['COMPANY_USE'], memberships: [],
        })
        for (const session of [companyUserOf(company, false), companyUserOf(other, true), student]) {
            await expect(save(company.id, session)).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        }
        expect(await iconsOf(company.id)).toEqual(none)

        await save(company.id, companyUserOf(company, true))
        expect(await iconsOf(company.id)).toEqual(icons)
        expect(await iconsOf(other.id)).toEqual(none)
        await save(company.id, Session.fromJsObject({
            user: null, permissions: ['COMPANY_ADMIN'], memberships: [],
        }), none.inputs)
        expect(await iconsOf(company.id)).toEqual(none)
    })

    test('go with the company, and leave those of others', async () => {
        const [leaving, staying] = [await createCompany('Ikoner Ut AS'), await createCompany('Ikoner Blir AS')]
        const session = Session.fromJsObject({ user: null, permissions: ['COMPANY_ADMIN'], memberships: [] })
        await save(leaving.id, session)
        await save(staying.id, session)

        await companyOperations.destroy.internalCall({ params: { id: leaving.id } })

        expect(await prisma.socialIcons.findMany({
            where: { companyId: { in: [leaving.id, staying.id] } }, select: { companyId: true },
        })).toEqual([{ companyId: staying.id }])
    })
})

function createUser(username: string) {
    return userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Ola',
            lastname: 'Nordmann',
            username,
            emailVerified: new Date().toISOString(),
        },
    })
}
