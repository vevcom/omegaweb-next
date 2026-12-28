import { prisma } from '@/prisma-pn-client-instance'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { beforeAll, expect, test } from '@jest/globals'
import { readFileSync } from 'node:fs'

// The suite's database is pushed from the schema, which no longer has the columns the migration reads. They are
// put back, and the migration's data steps are run alone on ads given what the release before it wrote.
const migration = readFileSync('src/prisma/migrations/20261229100000_job_ad_deadline_kind/migration.sql', 'utf8')
const dataSteps = migration
    .slice(migration.indexOf('UPDATE "JobAd"'), migration.indexOf('ALTER TABLE "JobAd" ALTER COLUMN "applyLinkId"'))
    .split(/;$/m)
    .filter(statement => /^(?:UPDATE|INSERT)/m.test(statement))

const deadline = new Date('2026-07-10T12:00:00Z')

beforeAll(async () => {
    await prisma.$executeRaw`
        ALTER TABLE "JobAd" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true,
        ADD COLUMN "rollingDueDate" BOOLEAN NOT NULL DEFAULT false
    `
})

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
    const { id, applyLinkId: linkBefore } = await jobAdOperations.create.internalCall({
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
    expect(dataSteps).toHaveLength(3)
    for (const step of dataSteps) await prisma.$executeRawUnsafe(step)
    const jobAd = await prisma.jobAd.findUniqueOrThrow({ where: { id }, include: { applyLink: true } })
    expect(jobAd).toMatchObject({
        ...becomes,
        applicationDeadline,
        lastActiveDay: null,
        applyLink: { name: `jobAdApplyLink-${id}`, text: 'Søk på stillingen', url: '' },
    })
    expect(jobAd.applyLinkId).not.toBe(linkBefore)
    // The step is run once on a database, and the next case meets this ad again.
    await jobAdOperations.destroy.internalCall({ params: { id } })
})
