import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { companySessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { expectNotFound } from 'tests/expectNotFound'
import { testSession } from 'tests/utils'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { JobType } from '@/prisma-generated-pn-types'

const jobAdReader = testSession({ permissions: ['JOBAD_USE'] })
const visitor = Session.empty()

let companyId: number
let member: AnySession
let otherCompanyUser: AnySession
let newestActiveId: number
let olderActiveId: number
let inactiveId: number

beforeAll(async () => {
    const company = await prisma.company.create({ data: { name: 'Annonsetest AS', description: '' } })
    const otherCompany = await prisma.company.create({ data: { name: 'Annonsetest To AS', description: '' } })
    companyId = company.id
    member = await companyUserSessionOf(companyId, 'annonse-medlem@example.com')
    otherCompanyUser = await companyUserSessionOf(otherCompany.id, 'annonse-annen@example.com')

    olderActiveId = await createJobAd(companyId, 'Eldre aktiv', { active: true, createdAt: '2026-01-01T00:00:00Z' })
    inactiveId = await createJobAd(companyId, 'Utløpt', { active: false, createdAt: '2026-03-01T00:00:00Z' })
    newestActiveId = await createJobAd(companyId, 'Nyeste aktiv', { active: true, createdAt: '2026-02-01T00:00:00Z' })
    await createJobAd(otherCompany.id, 'Annen bedrift', { active: true, createdAt: '2026-02-01T00:00:00Z' })
})

describe('reading a job ad', () => {
    test('a user of its company reads it without JOBAD_USE, also when it is inactive', async () => {
        expect(member.permissions).not.toContain('JOBAD_USE')
        const jobAd = await jobAdOperations.read({ params: { id: inactiveId }, session: member })
        expect(jobAd).toMatchObject({ id: inactiveId, active: false, companyId })
    })

    test('a user of another company may not', async () => {
        await expect(jobAdOperations.read({ params: { id: newestActiveId }, session: otherCompanyUser }))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
    })

    test('JOBAD_USE reads it, and a visitor without it may not', async () => {
        const jobAd = await jobAdOperations.read({ params: { id: inactiveId }, session: jobAdReader })
        expect(jobAd.id).toBe(inactiveId)
        await expect(jobAdOperations.read({ params: { id: inactiveId }, session: visitor }))
            .rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
    })
})

describe('reading the job ads of a company', () => {
    test('they are every ad of the company, the active ones newest first and then the inactive', async () => {
        const jobAds = await jobAdOperations.readOfCompany({ params: { companyId }, session: member })
        expect(jobAds.map(jobAd => jobAd.id)).toEqual([newestActiveId, olderActiveId, inactiveId])
    })

    test('a user of another company may not read them', async () => {
        await expect(jobAdOperations.readOfCompany({ params: { companyId }, session: otherCompanyUser }))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
    })

    test('JOBAD_USE reads them, and a visitor without it may not', async () => {
        const jobAds = await jobAdOperations.readOfCompany({ params: { companyId }, session: jobAdReader })
        expect(jobAds).toHaveLength(3)
        await expect(jobAdOperations.readOfCompany({ params: { companyId }, session: visitor }))
            .rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
    })
})

describe('the lists of job ads', () => {
    const name = 'Listetest'
    let mainId: number
    let sponsorNewId: number
    let sponsorOldId: number
    const inactiveIds: number[] = []

    beforeAll(async () => {
        const sponsor = await prisma.company.create({
            data: { name: 'Annonsetest Sponsor AS', description: '', sponsorTier: 'SPONSOR' },
        })
        const main = await prisma.company.create({
            data: { name: 'Annonsetest Hoved AS', description: '', sponsorTier: 'MAIN' },
        })
        sponsorOldId = await createJobAd(sponsor.id, `${name} gammel`, { active: true, createdAt: '2026-01-01T00:00:00Z' })
        sponsorNewId = await createJobAd(sponsor.id, `${name} ny`, { active: true, createdAt: '2026-05-01T00:00:00Z' })
        mainId = await createJobAd(main.id, `${name} hoved`, { active: true, createdAt: '2025-01-01T00:00:00Z' })
        for (const type of ['OTHER', 'CONTRACT', 'OTHER', 'OTHER'] as const) {
            inactiveIds.push(await createJobAd(main.id, `${name} utløpt`, {
                active: false,
                createdAt: '2026-06-01T00:00:00Z',
                type,
            }))
        }
    })

    test('the active ones are read by the tier of their company, then the newest first', async () => {
        const jobAds = await jobAdOperations.readActive({ session: jobAdReader })
        const ids = jobAds.map(jobAd => jobAd.id)
        expect(ids.slice(0, 3)).toEqual([mainId, sponsorNewId, sponsorOldId])
        expect(ids).toEqual(expect.arrayContaining([newestActiveId, olderActiveId]))
        expect(ids).not.toContain(inactiveId)
    })

    test('those of the same tier and the same moment are read with the last made first', async () => {
        const sameMoment = { active: false, createdAt: '2026-04-01T00:00:00Z' }
        const { id } = await prisma.company.create({ data: { name: 'Annonsetest Samtidig AS', description: '' } })
        const [first, second, third] = [
            await createJobAd(id, 'Samtidig en', sameMoment),
            await createJobAd(id, 'Samtidig to', sameMoment),
            await createJobAd(id, 'Samtidig tre', sameMoment),
        ]

        const jobAds = await jobAdOperations.readOfCompany.internalCall({ params: { companyId: id } })
        expect(jobAds.map(jobAd => jobAd.id)).toEqual([third, second, first])
    })

    test('a search with a limit keeps the active ones', async () => {
        const { rows } = await jobAdOperations.search(careerJobAdPages)({
            params: { query: 'listeTEST', limit: 4 },
            session: jobAdReader,
        })
        expect(rows.map(({ id, active }) => [id, active])).toEqual([
            [mainId, true],
            [sponsorNewId, true],
            [sponsorOldId, true],
            [expect.any(Number), false],
        ])
    })

    test('a search finds a job ad by the name of its company', async () => {
        const { rows } = await jobAdOperations.search(careerJobAdPages)({
            params: { query: 'annonsetest sponsor' },
            session: jobAdReader,
        })
        expect(rows.map(({ id }) => id)).toEqual([sponsorNewId, sponsorOldId])
    })

    test('a page of the inactive ones goes on after the last of the page before, also once that is deleted', async () => {
        const [first, second, third, fourth] = inactiveIds
        const readPage = async (cursor: { id: number } | null, details: { name: string | null, type: JobType | null }) => (
            await jobAdOperations.readInactivePage.internalCall({
                params: {
                    paging: {
                        page: cursor ? { page: 1, pageSize: 2, cursor } : { page: 0, pageSize: 2, cursor: null },
                        details,
                    },
                },
            })
        ).map(({ id }) => id)

        const all = { name, type: null }
        expect(await readPage(null, all)).toEqual([first, second])
        expect(await readPage({ id: second }, all)).toEqual([third, fourth])
        const ofType = { name, type: 'OTHER' } as const
        expect(await readPage(null, ofType)).toEqual([first, third])
        await jobAdOperations.destroy.internalCall({ params: { id: third } })
        expect(await readPage({ id: third }, ofType)).toEqual([fourth])
    })
})

test('a job ad or a company that does not exist is not found', async () => {
    const params = { id: -1 }
    await expectNotFound(
        () => jobAdOperations.read.internalCall({ params }),
        () => jobAdOperations.update.internalCall({ params, data: { active: false } }),
        () => jobAdOperations.destroy.internalCall({ params }),
        () => createJobAd(1_000_000, 'Uten bedrift', { active: true, createdAt: '2026-01-01T00:00:00Z' }),
    )
    expect(await prisma.article.count({ where: { name: 'Uten bedrift' } })).toBe(0)
})

async function companyUserSessionOf(ofCompanyId: number, email: string) {
    const companyUser = await prisma.companyUser.create({
        data: {
            companyId: ofCompanyId,
            email,
            firstname: 'Kari',
            lastname: 'Nordmann',
            credentials: { create: { passwordHash: 'not a hash anyone can match' } },
        },
    })
    return Session.fromToken(await companySessionTokenOf(companyUser.id))
}

async function createJobAd(ofCompanyId: number, articleName: string, { active, createdAt, type = 'FULL_TIME' }: {
    active: boolean,
    createdAt: string,
    type?: JobType,
}) {
    const jobAd = await jobAdOperations.create.internalCall({
        data: {
            articleName,
            companyId: ofCompanyId,
            description: 'Vevcom søker en kakebaker',
            type,
            applicationDeadline: new Date('2027-01-01T00:00:00Z'),
            rollingDueDate: false,
        },
    })
    await prisma.jobAd.update({ where: { id: jobAd.id }, data: { active } })
    await prisma.article.update({ where: { id: jobAd.articleId }, data: { createdAt: new Date(createdAt) } })
    return jobAd.id
}
