import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { videoLinkDefaultText, videoLinkUnsetUrl } from '@/services/applications/committeeParticipation/constants'
import type { PrismaClient } from '@/prisma-generated-pn-client'

/**
 * Upserts the dev application periods (keyed on name), every committee's participation in each,
 * and an application from every user to every participating committee. Additive, so committees and
 * users added since the last run are filled in too.
 */
export const seedDevApplicationsAndPeriods = defineSeedOperation(async (prisma: PrismaClient) => {
    const applicationText = `
    Duis dolore minim pariatur quis do ut laboris sit esse laborum quis
    sint.Nisi eu consectetur officia irure proident magna culpa sunt.Lorem 
    reprehenderit pariatur est fugiat ea.Labore aliqua in eu veniam ex velit excepteur 
    sunt amet amet minim voluptate qui pariatur.Exercitation proident cupidatat adipisicing in incididunt 
    excepteur id aliquip sit.Dolor velit deserunt pariatur ipsum velit aute eu eiusmod esse.Voluptate veniam
     esse nostrud duis elit cillum laborum mollit magna consectetur dolore sit commodo.
    `
    const {
        Application, ApplicationPeriod, Committee, CommitteeParticipationInApplicationPeriod, User,
    } = prisma8Of(prisma).orm.public
    const committees = await Committee.select('id', 'name').all()
    const users = await User.select('id').all()

    const periods = [
        {
            endDate: new Date('2100-03-25'),
            endPriorityDate: new Date('2100-03-28'),
            startDate: new Date('2026-01-25'),
        },
        {
            endDate: new Date('2025-03-25'),
            endPriorityDate: new Date('2025-03-25'),
            startDate: new Date('2025-03-01'),
        },
        {
            endDate: new Date('2024-03-25'),
            endPriorityDate: new Date('2024-03-25'),
            startDate: new Date('2024-03-01'),
        },
        {
            endDate: new Date('2023-03-25'),
            endPriorityDate: new Date('2023-03-25'),
            startDate: new Date('2023-03-01'),
        },
    ].map((period, index) => ({ ...period, name: `dev_application_periods_${index}` }))

    // Read first, since the upsert of Prisma 8 uses up an id for a row that is there.
    const existingPeriods = await ApplicationPeriod.where(({ name }) => name.in(periods.map(period => period.name))).all()
    const applicationPeriods = await Promise.all(periods.map(async period =>
        existingPeriods.find(({ name }) => name === period.name) ?? await ApplicationPeriod.create(period)
    ))

    await Promise.all(applicationPeriods.flatMap(applicationPeriod => committees.map(async committee => {
        const participationIds = { committeeId: committee.id, applicationPeriodId: applicationPeriod.id }
        const existingParticipation = await CommitteeParticipationInApplicationPeriod
            .where(participationIds)
            .select('id')
            .first()
        const participation = existingParticipation
            ?? await CommitteeParticipationInApplicationPeriod.select('id').create({
                ...participationIds,
                paragraph: paragraph => paragraph.create({
                    contentMd: `${committee.name} søker nye medlemmer!\n\n${applicationText}`,
                    contentHtml: `<p>${committee.name} søker nye medlemmer!</p><p>${applicationText}</p>`,
                }),
                videoLink: link => link.create({
                    text: videoLinkDefaultText,
                    // Every other one unset, so both states show up in dev.
                    url: committee.id % 2 === 0
                        ? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
                        : videoLinkUnsetUrl,
                }),
            })
        await Application.createAndCount(users.map(user => ({
            priority: committee.id,
            text:
                committee.name
                + applicationPeriod.startDate.toUTCString()
                + applicationPeriod.endDate.toUTCString()
                + applicationText,
            userId: user.id,
            applicationPeriodCommitteeId: participation.id,
            applicationPeriodId: applicationPeriod.id,
        })), { onConflict: 'skip' })
    })))
})
