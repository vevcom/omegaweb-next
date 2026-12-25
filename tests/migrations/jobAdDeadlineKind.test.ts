import { prisma } from '@/prisma-pn-client-instance'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { expect, test } from '@jest/globals'
import { readFileSync } from 'node:fs'

// The suite's database is pushed from the schema, which still has the columns the migration reads, so its
// data step is run alone on ads given what the release before wrote.
const migration = readFileSync('src/prisma/migrations/20261226120000_job_ad_deadline_kind/migration.sql', 'utf8')
const dataStep = migration.slice(migration.indexOf('UPDATE "JobAd"'))

const deadline = new Date('2026-07-10T12:00:00Z')

test.each([
    { active: true, rolling: false, applicationDeadline: deadline, becomes: { archived: false, deadlineKind: 'DATE' } },
    { active: false, rolling: false, applicationDeadline: deadline, becomes: { archived: true, deadlineKind: 'DATE' } },
    { active: true, rolling: true, applicationDeadline: deadline, becomes: { archived: false, deadlineKind: 'ROLLING' } },
    { active: false, rolling: true, applicationDeadline: null, becomes: { archived: true, deadlineKind: 'ROLLING' } },
    { active: true, rolling: false, applicationDeadline: null, becomes: { archived: false, deadlineKind: 'ROLLING' } },
])('active $active, rolling $rolling and the deadline $applicationDeadline', async ({
    active, rolling, applicationDeadline, becomes,
}) => {
    const company = await prisma.company.create({
        data: { name: `Migrering ${active} ${rolling} ${applicationDeadline?.getTime()}`, description: '' },
    })
    const { id } = await jobAdOperations.create.internalCall({
        data: {
            articleName: 'Fyrvokter',
            companyId: company.id,
            description: '',
            type: 'FULL_TIME',
            deadlineKind: 'DATE',
            applicationDeadline: deadline,
        },
    })
    await prisma.$executeRaw`
        UPDATE "JobAd" SET "active" = ${active}, "rollingDueDate" = ${rolling},
            "applicationDeadline" = ${applicationDeadline}::timestamp
        WHERE "id" = ${id}
    `
    await prisma.$executeRawUnsafe(dataStep)
    expect(await prisma.jobAd.findUniqueOrThrow({ where: { id } })).toMatchObject({
        ...becomes,
        applicationDeadline,
        lastActiveDay: null,
    })
})
