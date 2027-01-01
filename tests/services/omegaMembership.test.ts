import { queriesWaitForALock, settled } from 'tests/eventLock'
import { createTestUser } from 'tests/users'
import { admissionOperations } from '@/services/admission/operations'
import { allAdmissions } from '@/services/admission/constants'
import { omegaMembershipGroupOperations } from '@/services/groups/omegaMembershipGroups/operations'
import { prisma } from '@/prisma-pn-client-instance'
import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import logger from '@/lib/logger'
import { afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import { Client as DatabaseClient } from 'pg'
import type { Admission, Prisma } from '@/prisma-generated-pn-types'

const readOmegaMemberships = (userId: number) => prisma.membership.findMany({
    where: {
        userId,
        active: true,
        group: { groupType: 'OMEGA_MEMBERSHIP_GROUP' },
    },
    select: {
        order: true,
        group: { select: { omegaMembershipGroup: { select: { omegaMembershipLevel: true } } } },
    },
})

const dropOmegaMemberships = (userId: number) => prisma.membership.deleteMany({
    where: { userId, group: { groupType: 'OMEGA_MEMBERSHIP_GROUP' } },
})

describe('read', () => {
    test('logs a level that has no group, and not an id that has none', async () => {
        const level = await prisma.omegaMembershipGroup.delete({ where: { omegaMembershipLevel: 'SYSKEN' } })
        const logged = jest.spyOn(logger, 'error').mockImplementation(() => logger)

        await expect(omegaMembershipGroupOperations.read.internalCall({ params: { id: level.id } }))
            .rejects.toThrow(new Smorekopp('NOT FOUND'))
        expect(logged).not.toHaveBeenCalled()

        await expect(omegaMembershipGroupOperations.read.internalCall({ params: { omegaMembershipLevel: 'SYSKEN' } }))
            .rejects.toThrow(new Smorekopp('NOT FOUND'))
        expect(logged.mock.calls).toEqual([[expect.stringContaining('SYSKEN')]])

        logged.mockRestore()
        await prisma.omegaMembershipGroup.create({ data: level })
    })
})

describe('readUserLevel', () => {
    // The omega membership service asks the admission service which level a broken membership
    // should be rewritten to, and the admission service asks it back to promote a user who has
    // just sat their last trial. Both directions are only used from inside an operation, so the
    // import cycle resolves - this fails at module load if that ever stops being true.
    test('the admission and omega membership services can both be imported', () => {
        expect(typeof admissionOperations.userCompletedTrials).toBe('function')
        expect(typeof omegaMembershipGroupOperations.readUserLevel).toBe('function')
    })

    test('leaves a user holding exactly one membership alone', async () => {
        const user = await createTestUser('omegamembershipone')
        const before = await readOmegaMemberships(user.id)
        expect(before).toHaveLength(1)

        const resolved = await omegaMembershipGroupOperations.readUserLevel.internalCall({
            params: { userId: user.id },
        })

        expect(resolved.level).toBe('DEN_GEMENE_HOB')
        expect(resolved.order).toBe(before[0].order)
    })

    test('a user holding no membership is written back as a soelle', async () => {
        const user = await createTestUser('omegamembershiptwo')
        await dropOmegaMemberships(user.id)

        const resolved = await omegaMembershipGroupOperations.readUserLevel.internalCall({
            params: { userId: user.id },
        })

        expect(resolved.level).toBe('SOELLE')
        const after = await readOmegaMemberships(user.id)
        expect(after).toHaveLength(1)
        expect(after[0].group.omegaMembershipGroup?.omegaMembershipLevel).toBe('SOELLE')
    })

    test('a user who has sat every trial is written back as a sysken', async () => {
        const user = await createTestUser('omegamembershipthree')
        await prisma.admissionTrial.createMany({
            data: [
                { userId: user.id, admission: 'PLIKTTIAENESTE' },
                { userId: user.id, admission: 'PROEVELSEN' },
            ],
        })
        await dropOmegaMemberships(user.id)

        const resolved = await omegaMembershipGroupOperations.readUserLevel.internalCall({
            params: { userId: user.id },
        })

        expect(resolved.level).toBe('SYSKEN')
        const after = await readOmegaMemberships(user.id)
        expect(after).toHaveLength(1)
        expect(after[0].group.omegaMembershipGroup?.omegaMembershipLevel).toBe('SYSKEN')
    })

    test('a user holding several memberships is collapsed down to one', async () => {
        const user = await createTestUser('omegamembershipfour')
        const omegaMembershipGroups = await prisma.omegaMembershipGroup.findMany()
        const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })

        await dropOmegaMemberships(user.id)
        await prisma.membership.createMany({
            data: omegaMembershipGroups.map(group => ({
                userId: user.id,
                groupId: group.groupId,
                order,
                admin: false,
                active: true,
            })),
        })
        expect(await readOmegaMemberships(user.id)).toHaveLength(omegaMembershipGroups.length)

        const resolved = await omegaMembershipGroupOperations.readUserLevel.internalCall({
            params: { userId: user.id },
        })

        expect(resolved.level).toBe('SOELLE')
        expect(await readOmegaMemberships(user.id)).toHaveLength(1)
    })

    test('several reads at once of a user holding no membership all answer, and write one', async () => {
        const user = await createTestUser('omegamembershipatonce')
        await dropOmegaMemberships(user.id)
        const readLevel = () => settled(omegaMembershipGroupOperations.readUserLevel.internalCall({
            params: { userId: user.id },
        }))

        // Whatever writes a level waits for the row of its user, so each read has found none before any is written.
        const { reads } = await prisma.$transaction(async tx => {
            await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`
            const started = [readLevel(), readLevel(), readLevel()]
            await queriesWaitForALock(started.length)
            return { reads: Promise.all(started) }
        }, { timeout: 20_000 })

        const answers = await reads
        const memberships = await readOmegaMemberships(user.id)
        expect(memberships).toHaveLength(1)
        const answer = { ok: true, value: { level: 'SOELLE', order: memberships[0].order } }
        expect(answers).toEqual([answer, answer, answer])
    })

    test('a user who does not exist is not found', async () => {
        const { _max: { id } } = await prisma.user.aggregate({ _max: { id: true } })
        const params = { userId: (id ?? 0) + 1000 }

        await expect(omegaMembershipGroupOperations.readUserLevel.internalCall({ params }))
            .rejects.toMatchObject({ errorCode: 'NOT FOUND' })
        await expect(omegaMembershipGroupOperations.updateUserLevel.internalCall({
            params: { ...params, omegaMembershipLevel: 'SOELLE', onlyUpgrade: false },
        })).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
    })
})

describe('userCompletedTrials', () => {
    test('is false until every admission has been sat', async () => {
        const user = await createTestUser('omegamembershipfive')
        const completed = () => admissionOperations.userCompletedTrials.internalCall({
            params: { userId: user.id },
        })

        expect(await completed()).toBe(false)

        await prisma.admissionTrial.create({ data: { userId: user.id, admission: 'PLIKTTIAENESTE' } })
        expect(await completed()).toBe(false)

        await prisma.admissionTrial.create({ data: { userId: user.id, admission: 'PROEVELSEN' } })
        expect(await completed()).toBe(true)
    })
})

const countTrials = (userId: number) => prisma.admissionTrial.count({ where: { userId } })

const setLevel = (userId: number, omegaMembershipLevel: 'SOELLE' | 'SYSKEN' | 'DEN_GEMENE_HOB') =>
    omegaMembershipGroupOperations.updateUserLevel.internalCall({
        params: { userId, omegaMembershipLevel, onlyUpgrade: false },
    })

describe('updateUserLevel resets admission trials', () => {
    test('demoting a sysken to soelle clears the trials they sat', async () => {
        const user = await createTestUser('omegamembershipsix')
        await prisma.admissionTrial.createMany({
            data: [
                { userId: user.id, admission: 'PLIKTTIAENESTE' },
                { userId: user.id, admission: 'PROEVELSEN' },
            ],
        })
        await setLevel(user.id, 'SYSKEN')
        expect(await countTrials(user.id)).toBe(2)

        await setLevel(user.id, 'SOELLE')

        expect(await countTrials(user.id)).toBe(0)
    })

    test('demoting to den gemene hob clears them too', async () => {
        const user = await createTestUser('omegamembershipseven')
        await prisma.admissionTrial.createMany({
            data: [
                { userId: user.id, admission: 'PLIKTTIAENESTE' },
                { userId: user.id, admission: 'PROEVELSEN' },
            ],
        })
        await setLevel(user.id, 'SYSKEN')

        await setLevel(user.id, 'DEN_GEMENE_HOB')

        expect(await countTrials(user.id)).toBe(0)
    })

    test('promoting to sysken keeps the ones already sat', async () => {
        const user = await createTestUser('omegamembershipeight')
        await setLevel(user.id, 'SOELLE')
        await prisma.admissionTrial.createMany({
            data: [
                { userId: user.id, admission: 'PLIKTTIAENESTE' },
                { userId: user.id, admission: 'PROEVELSEN' },
            ],
        })

        await setLevel(user.id, 'SYSKEN')

        expect(await countTrials(user.id)).toBe(2)
    })

    test('promoting to sysken credits the trials the user never sat', async () => {
        const user = await createTestUser('omegamembershipthirteen')
        await setLevel(user.id, 'SOELLE')
        expect(await countTrials(user.id)).toBe(0)

        await setLevel(user.id, 'SYSKEN')

        // A sysken without the full set would read back as a soelle the next time the membership
        // has to be worked out.
        expect(await countTrials(user.id)).toBe(allAdmissions.length)
        expect(await admissionOperations.userCompletedTrials.internalCall({
            params: { userId: user.id },
        })).toBe(true)
    })

    test('a trial the user really sat is not re-dated by the promotion', async () => {
        const user = await createTestUser('omegamembershipfourteen')
        await setLevel(user.id, 'SOELLE')
        const sat = await prisma.admissionTrial.create({
            data: { userId: user.id, admission: 'PLIKTTIAENESTE', datetime: new Date('2020-01-01') },
        })

        await setLevel(user.id, 'SYSKEN')

        const trials = await prisma.admissionTrial.findMany({ where: { userId: user.id } })
        expect(trials).toHaveLength(allAdmissions.length)
        expect(trials.find(trial => trial.admission === 'PLIKTTIAENESTE')?.datetime).toEqual(sat.datetime)
    })
})

describe('createTrial only accepts a soelle', () => {
    // createTrial writes the acting user onto the trial as `registeredBy`, which is why its
    // authorizer requires a session user - so the tests hand it one rather than bypassing auth.
    let registrarSession: ReturnType<typeof Session.fromJsObject>
    let registrarId: number

    beforeAll(async () => {
        const registrar = await createTestUser('omegaregistrar')
        registrarId = registrar.id
        registrarSession = Session.fromJsObject({
            memberships: [],
            permissions: ['ADMISSION_USE'],
            user: registrar,
        })
    })

    const createTrial = (userId: number, admission: 'PLIKTTIAENESTE' | 'PROEVELSEN' = 'PLIKTTIAENESTE') =>
        admissionOperations.createTrial({
            params: { admission, registeredById: registrarId },
            data: { userId },
            session: registrarSession,
        })

    test('a soelle may sit a trial', async () => {
        const user = await createTestUser('omegamembershipnine')
        await setLevel(user.id, 'SOELLE')

        await createTrial(user.id)

        expect(await countTrials(user.id)).toBe(1)
    })

    test('a broken membership stays repaired when the trial is rejected', async () => {
        const user = await createTestUser('omegamembershiprepair')
        await setLevel(user.id, 'SYSKEN')
        await dropOmegaMemberships(user.id)

        await expect(createTrial(user.id)).rejects.toThrow(Smorekopp)

        const levels = (await readOmegaMemberships(user.id))
            .map(membership => membership.group.omegaMembershipGroup?.omegaMembershipLevel)
        expect(levels).toEqual(['SYSKEN'])
    })

    test('den gemene hob may not', async () => {
        const user = await createTestUser('omegamembershipten')
        expect((await readOmegaMemberships(user.id))[0]
            .group.omegaMembershipGroup?.omegaMembershipLevel).toBe('DEN_GEMENE_HOB')

        await expect(createTrial(user.id)).rejects.toThrow(Smorekopp)
        expect(await countTrials(user.id)).toBe(0)
    })

    test('a sysken may not', async () => {
        const user = await createTestUser('omegamembositeleven')
        await setLevel(user.id, 'SYSKEN')
        // Becoming a sysken credits the full set, so what is checked is that the rejected call
        // leaves them exactly as they were rather than that they hold none.
        const before = await countTrials(user.id)

        await expect(createTrial(user.id)).rejects.toThrow(Smorekopp)
        expect(await countTrials(user.id)).toBe(before)
    })

    test('sitting the last trial makes the soelle a sysken', async () => {
        const user = await createTestUser('omegamembershiptwelve')
        await setLevel(user.id, 'SOELLE')

        await createTrial(user.id, 'PLIKTTIAENESTE')
        expect((await omegaMembershipGroupOperations.readUserLevel.internalCall({
            params: { userId: user.id },
        })).level).toBe('SOELLE')

        await createTrial(user.id, 'PROEVELSEN')

        expect((await omegaMembershipGroupOperations.readUserLevel.internalCall({
            params: { userId: user.id },
        })).level).toBe('SYSKEN')
        expect(await countTrials(user.id)).toBe(2)
    })

    test('is registered by the session\'s own user', async () => {
        const user = await createTestUser('omegamembershipnamed')
        await setLevel(user.id, 'SOELLE')
        const someoneElse = await createTestUser('omegaregistrarnamed')

        await expect(admissionOperations.createTrial({
            params: { admission: 'PLIKTTIAENESTE', registeredById: someoneElse.id },
            data: { userId: user.id },
            session: registrarSession,
        })).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
        expect(await countTrials(user.id)).toBe(0)
    })

    test('a soelle may not register a trial for themselves', async () => {
        await setLevel(registrarId, 'SOELLE')

        await expect(createTrial(registrarId)).rejects.toThrow(Smorekopp)
        expect(await countTrials(registrarId)).toBe(0)
    })
})

describe('inferUserLevel', () => {
    const inferLevel = (userId: number) => omegaMembershipGroupOperations.inferUserLevel.internalCall({
        params: { userId },
    })

    // Only omega programmes are seeded, so a programme outside omega has to be made here.
    const addToStudyProgramme = async (userId: number, code: string, partOfOmega: boolean) => {
        const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
        const studyProgramme = await prisma.studyProgramme.upsert({
            where: { code },
            update: {},
            create: {
                name: code,
                code,
                partOfOmega,
                group: { create: { groupType: 'STUDY_PROGRAMME', order } },
            },
            select: { groupId: true },
        })
        await prisma.membership.create({
            data: {
                userId,
                groupId: studyProgramme.groupId,
                order,
                admin: false,
                active: true,
            },
        })
    }

    test('a user on no study programme is part of den gemene hob', async () => {
        const user = await createTestUser('omegainferone')
        expect(await inferLevel(user.id)).toBe('DEN_GEMENE_HOB')
    })

    test('a user on a programme that is part of omega is a soelle', async () => {
        const user = await createTestUser('omegainfertwo')
        await addToStudyProgramme(user.id, 'TESTOMEGA', true)

        expect(await inferLevel(user.id)).toBe('SOELLE')
    })

    test('a user on a programme outside omega is part of den gemene hob', async () => {
        const user = await createTestUser('omegainferthree')
        await addToStudyProgramme(user.id, 'TESTOTHER', false)

        expect(await inferLevel(user.id)).toBe('DEN_GEMENE_HOB')
    })

    test('applying it upgrades den gemene hob but leaves a sysken alone', async () => {
        const user = await createTestUser('omegainferfour')
        await addToStudyProgramme(user.id, 'TESTOMEGA', true)

        const applyInferred = async () => omegaMembershipGroupOperations.updateUserLevel.internalCall({
            params: {
                userId: user.id,
                omegaMembershipLevel: await inferLevel(user.id),
                onlyUpgrade: true,
            },
        })

        await applyInferred()
        expect((await omegaMembershipGroupOperations.readUserLevel.internalCall({
            params: { userId: user.id },
        })).level).toBe('SOELLE')

        await setLevel(user.id, 'SYSKEN')
        await applyInferred()

        expect((await omegaMembershipGroupOperations.readUserLevel.internalCall({
            params: { userId: user.id },
        })).level).toBe('SYSKEN')
    })
})

describe('updateUserOrder', () => {
    const readOrder = async (userId: number) => (await omegaMembershipGroupOperations.readUserLevel.internalCall({
        params: { userId },
    })).order

    const setOrder = (userId: number, order: number) => omegaMembershipGroupOperations.updateUserOrder.internalCall({
        params: { userId },
        data: { order },
    })

    test('moves the active membership to the given order, keeping its level', async () => {
        const user = await createTestUser('omegaorderone')
        await setLevel(user.id, 'SOELLE')
        const { order: current } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })

        await setOrder(user.id, current - 1)

        const membership = await omegaMembershipGroupOperations.readUserLevel.internalCall({
            params: { userId: user.id },
        })
        expect(membership.order).toBe(current - 1)
        expect(membership.level).toBe('SOELLE')
        expect(await readOmegaMemberships(user.id)).toHaveLength(1)
    })

    test('leaves a membership already of that order alone', async () => {
        const user = await createTestUser('omegaordertwo')
        const before = await readOrder(user.id)

        await setOrder(user.id, before)

        expect(await readOrder(user.id)).toBe(before)
        expect(await readOmegaMemberships(user.id)).toHaveLength(1)
    })

    test('refuses an order that does not exist', async () => {
        const user = await createTestUser('omegaorderthree')
        const before = await readOrder(user.id)

        await expect(setOrder(user.id, 9999)).rejects.toThrow(Smorekopp)

        expect(await readOrder(user.id)).toBe(before)
    })

    test('collapses onto a membership of the same level already sitting at the target order', async () => {
        const user = await createTestUser('omegaorderfour')
        await setLevel(user.id, 'SOELLE')
        const { order: current } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
        const soelle = await prisma.omegaMembershipGroup.findUniqueOrThrow({
            where: { omegaMembershipLevel: 'SOELLE' },
        })

        // An inactive duplicate of the same membership, an order behind.
        await prisma.membership.create({
            data: {
                userId: user.id,
                groupId: soelle.groupId,
                order: current - 1,
                admin: false,
                active: false,
            },
        })

        await setOrder(user.id, current - 1)

        // The den gemene hob membership the user was created with stays, inactive - what is
        // checked is that the soelle group holds one membership, not two.
        const all = await prisma.membership.findMany({
            where: { userId: user.id, groupId: soelle.groupId },
        })
        expect(all).toHaveLength(1)
        expect(all[0].order).toBe(current - 1)
        expect(all[0].active).toBe(true)
    })
})

describe('the level and the trials of a user are written by one at a time', () => {
    let registeredById: number
    beforeAll(async () => {
        registeredById = (await createTestUser('omegaregistraratonce')).id
    })
    afterEach(() => {
        jest.restoreAllMocks()
    })

    const readLevel = (userId: number) => omegaMembershipGroupOperations.readUserLevel.internalCall({ params: { userId } })
    const registerTrial = (userId: number, admission: Admission) => admissionOperations.createTrial.internalCall({
        params: { admission, registeredById },
        data: { userId },
    })
    const readTrials = (userId: number) => prisma.admissionTrial.findMany({
        where: { userId },
        select: { admission: true, registeredById: true },
        orderBy: { admission: 'asc' },
    })
    const delay = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds))
    const rounds = Array.from({ length: 10 }, (_, round) => round)

    /**
     * Lines the calls up at the row of the user, which each of them must have to write, and lets them go. What is done
     * meanwhile is done by the one who holds the row.
     */
    async function allAtOnce<Result>(
        userId: number,
        calls: (() => Promise<Result>)[],
        meanwhile?: (tx: Prisma.TransactionClient) => Promise<void>,
    ) {
        const { ended } = await prisma.$transaction(async tx => {
            await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`
            const started = calls.map(call => settled(call()))
            await queriesWaitForALock(calls.length)
            await meanwhile?.(tx)
            return { ended: Promise.all(started) }
        }, { timeout: 20_000 })
        return await ended
    }

    test.each(rounds)(
        'a read and a sign-in that decide on different levels leave one active, round %i',
        async round => {
            const user = await createTestUser(`omegatwolevels${round}`)
            await dropOmegaMemberships(user.id)
            const read = () => readLevel(user.id)
            const signIn = () => omegaMembershipGroupOperations.updateUserLevel.internalCall({
                params: { userId: user.id, omegaMembershipLevel: 'DEN_GEMENE_HOB', onlyUpgrade: true },
            })

            const ended = await allAtOnce<unknown>(user.id, round % 2 ? [read, signIn] : [signIn, read])

            expect(ended.map(({ ok }) => ok)).toEqual([true, true])
            expect(await readOmegaMemberships(user.id)).toHaveLength(1)
            expect(ended).toContainEqual({ ok: true, value: await readLevel(user.id) })
        },
    )

    test.each(rounds)('a read held up while the trials are registered harms neither, round %i', async round => {
        const user = await createTestUser(`omegareadheldup${round}`)
        await dropOmegaMemberships(user.id)
        const inferred = Promise.withResolvers<void>()
        const goOn = Promise.withResolvers<void>()
        const infer = admissionOperations.userCompletedTrials.internalCall
        jest.spyOn(admissionOperations.userCompletedTrials, 'internalCall').mockImplementationOnce(async args => {
            const completed = await infer(args)
            inferred.resolve()
            await goOn.promise
            return completed
        })

        const reading = settled(readLevel(user.id))
        await inferred.promise
        const registering = settled((async () => {
            await registerTrial(user.id, 'PLIKTTIAENESTE')
            await registerTrial(user.id, 'PROEVELSEN')
        })())
        await Promise.race([registering, queriesWaitForALock(1)])
        goOn.resolve()

        expect(await registering).toMatchObject({ ok: true })
        expect(await reading).toMatchObject({ ok: true })
        expect(await readOmegaMemberships(user.id)).toHaveLength(1)
        expect((await readLevel(user.id)).level).toBe('SYSKEN')
        expect(await readTrials(user.id)).toEqual([
            { admission: 'PLIKTTIAENESTE', registeredById },
            { admission: 'PROEVELSEN', registeredById },
        ])
    })

    test('a trial registered at once with reads of a user without a membership is kept, many rounds', async () => {
        for (let round = 0; round < 20; round++) {
            const user = await createTestUser(`omegatrialkept${round}`)
            await dropOmegaMemberships(user.id)

            const ended = await Promise.all([
                delay(round % 4).then(() => readLevel(user.id)),
                registerTrial(user.id, 'PLIKTTIAENESTE'),
                delay((round + 2) % 4).then(() => readLevel(user.id)),
            ].map(settled<unknown>))

            expect(ended.map(({ ok }) => ok)).toEqual([true, true, true])
            expect(await readTrials(user.id)).toEqual([{ admission: 'PLIKTTIAENESTE', registeredById }])
            expect(await readOmegaMemberships(user.id)).toHaveLength(1)
        }
    }, 30_000)

    test('the two last trials registered at once make the soelle a sysken', async () => {
        const user = await createTestUser('omegalasttwotrials')
        await setLevel(user.id, 'SOELLE')

        const ended = await allAtOnce(user.id, allAdmissions.map(admission => () => registerTrial(user.id, admission)))

        expect(ended.map(({ ok }) => ok)).toEqual([true, true])
        expect(await readTrials(user.id)).toHaveLength(allAdmissions.length)
        expect((await readLevel(user.id)).level).toBe('SYSKEN')
    })

    test.each([
        { level: 'DEN_GEMENE_HOB', kept: 0 },
        { level: 'SYSKEN', kept: allAdmissions.length },
    ] as const)('a trial is refused when the user became $level while it waited', async ({ level, kept }) => {
        const user = await createTestUser(`omegamovedto${level.slice(0, 3).toLowerCase()}`)
        await setLevel(user.id, 'SOELLE')

        const [registering] = await allAtOnce(
            user.id,
            [() => registerTrial(user.id, 'PROEVELSEN')],
            tx => omegaMembershipGroupOperations.updateUserLevel.internalCall({
                params: { userId: user.id, omegaMembershipLevel: level, onlyUpgrade: false },
                prisma: tx,
            }),
        )

        expect(registering).toMatchObject({ ok: false, error: { errorCode: 'BAD PARAMETERS' } })
        const trials = await readTrials(user.id)
        expect(trials).toHaveLength(kept)
        expect(trials.filter(trial => trial.registeredById !== null)).toEqual([])
    })

    test('the level is neither locked nor written outside a transaction', async () => {
        const user = await createTestUser('omegaoutsidetransaction')
        const { lockUserLevel, writeUserLevel } = omegaMembershipGroupOperations.internal

        await expect(lockUserLevel.internalCall({ params: { userId: user.id } }))
            .rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        await expect(writeUserLevel.internalCall({
            params: { userId: user.id, omegaMembershipLevel: 'SOELLE', onlyUpgrade: false },
        })).rejects.toMatchObject({ errorCode: 'SERVER ERROR' })
        expect((await readLevel(user.id)).level).toBe('DEN_GEMENE_HOB')
    })

    test('two who register a trial for each other at once do not wait for each other', async () => {
        const [one, other] = [await createTestUser('omegaeachotherone'), await createTestUser('omegaeachothertwo')]
        await setLevel(one.id, 'SOELLE')
        await setLevel(other.id, 'SOELLE')

        for (const admission of allAdmissions) {
            await Promise.all([[one, other], [other, one]].map(([registrar, user]) =>
                admissionOperations.createTrial.internalCall({
                    params: { admission, registeredById: registrar.id },
                    data: { userId: user.id },
                })
            ))
        }

        expect([(await readLevel(one.id)).level, (await readLevel(other.id)).level]).toEqual(['SYSKEN', 'SYSKEN'])
    })

    test('a read of a user who holds one membership only selects, and takes no lock', async () => {
        const user = await createTestUser('omegacommonread')
        const query = jest.spyOn(DatabaseClient.prototype, 'query')

        await readLevel(user.id)

        const statements = query.mock.calls.map(([statement]) => textOf(statement))
        expect(statements).toHaveLength(3)
        for (const statement of statements) {
            expect(statement).toMatch(/^SELECT /)
            expect(statement).not.toMatch(/ FOR /)
        }
    })

    function textOf(statement: unknown) {
        if (typeof statement === 'object' && statement !== null && 'text' in statement) return String(statement.text)
        return String(statement)
    }
})

describe('updateUserLevel keeps the levels a user has been through', () => {
    const readAllOmegaMemberships = (userId: number) => prisma.membership.findMany({
        where: { userId, group: { groupType: 'OMEGA_MEMBERSHIP_GROUP' } },
        select: {
            order: true,
            active: true,
            group: { select: { omegaMembershipGroup: { select: { omegaMembershipLevel: true } } } },
        },
    })
    const levelOf = (membership: Awaited<ReturnType<typeof readAllOmegaMemberships>>[number]) =>
        membership.group.omegaMembershipGroup?.omegaMembershipLevel

    test('promoting a soelle leaves the soelle membership inactive', async () => {
        const user = await createTestUser('omegahistoryone')
        await setLevel(user.id, 'SOELLE')

        await setLevel(user.id, 'SYSKEN')

        const all = await readAllOmegaMemberships(user.id)
        expect(all.filter(membership => membership.active).map(levelOf)).toEqual(['SYSKEN'])
        expect(all.find(membership => levelOf(membership) === 'SOELLE')?.active).toBe(false)
    })

    test('putting a user back at a level reactivates the membership they held, of its own order', async () => {
        const user = await createTestUser('omegahistorytwo')
        await setLevel(user.id, 'SOELLE')
        const { order: current } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
        await omegaMembershipGroupOperations.updateUserOrder.internalCall({
            params: { userId: user.id },
            data: { order: current - 1 },
        })
        await setLevel(user.id, 'SYSKEN')

        await setLevel(user.id, 'SOELLE')

        const resolved = await omegaMembershipGroupOperations.readUserLevel.internalCall({
            params: { userId: user.id },
        })
        expect(resolved).toEqual({ level: 'SOELLE', order: current - 1 })
        const all = await readAllOmegaMemberships(user.id)
        expect(all.filter(membership => levelOf(membership) === 'SOELLE')).toHaveLength(1)
        expect(all.find(membership => levelOf(membership) === 'SYSKEN')?.active).toBe(false)
    })

    test('a user holds at most one membership per level', async () => {
        const user = await createTestUser('omegahistorythree')
        await setLevel(user.id, 'SOELLE')
        await setLevel(user.id, 'SYSKEN')
        await setLevel(user.id, 'SOELLE')
        await setLevel(user.id, 'SYSKEN')

        const all = await readAllOmegaMemberships(user.id)
        const levels = all.map(levelOf)
        expect(new Set(levels).size).toBe(levels.length)
        expect(all.filter(membership => membership.active).map(levelOf)).toEqual(['SYSKEN'])
    })
})
