import { testSession, activeMembersOf } from 'tests/utils'
import { variantSetupsOf } from '@/services/events/setupDraft'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { eventOperations } from '@/services/events/operations'
import { eventQuotaOperations } from '@/services/events/quotas/operations'
import { eventRegistrationOperations } from '@/services/events/registration/operations'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { eventNotificationOperations } from '@/services/events/notifications/operations'
import { userOperations } from '@/services/users/operations'
import { companyOperations } from '@/services/careers/companies/operations'
import { EventKind } from '@/prisma-generated-pn-types'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import type { Data } from '@/services/serviceOperation'
import type { Permission } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

const HOUR = 60 * 60 * 1000
const period = {
    registrationStart: new Date(Date.now() - HOUR),
    registrationEnd: new Date(Date.now() + 24 * HOUR),
    takesPayment: false,
}
const open = { visibilityRequirements: [] as { conditions: [] }[] }
const svgLogo = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1"/></svg>')

let groupId: number
let userIds: number[]
let currentOrder: number
const notifySpy = jest.spyOn(eventNotificationOperations.internal.createInfoNotification, 'internalCall')

beforeAll(async () => {
    currentOrder = (await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })).order
    groupId = (await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            order: currentOrder,
            manualGroup: { create: { name: 'savers', shortName: 'savers' } },
        },
    })).id
    const users = await Promise.all(['first', 'second', 'third'].map(name => userOperations.create.internalCall({
        data: {
            email: `event-save-${name}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username: `event-save-${name}`,
            emailVerified: new Date().toISOString(),
        },
    })))
    userIds = users.map(user => user.id)
})

async function createEvent(name: string) {
    const event = await eventOperations.create.internalCall({
        params: {},
        data: {
            kind: 'ORDINARY',
            name,
            location: 'Lophtet',
            eventStart: new Date(Date.now() + 48 * HOUR),
            eventEnd: new Date(Date.now() + 50 * HOUR),
            takesRegistration: false,
            visibilityAdminRequirements: [{ conditions: [activeMembersOf(groupId)] }],
        },
    })
    return event.id
}

const save = (id: number, data: Data<typeof eventOperations.saveSetup>) => eventOperations.saveSetup.internalCall({
    params: { id },
    data,
})

const variantsOf = (eventId: number) => prisma.eventVariant.findMany({
    where: { eventId },
    orderBy: { order: 'asc' },
    include: { quotas: { orderBy: { order: 'asc' } } },
})

async function createEventWithQueue(name: string) {
    const eventId = await createEvent(name)
    await save(eventId, {
        waitingList: true,
        variants: [{ name: 'Påmelding', ...period, quotas: [{ name: 'Alle', places: 1, ...open }] }],
    })
    const [variant] = await variantsOf(eventId)
    const registrations = await Promise.all(userIds.slice(0, 2).map(userId =>
        eventRegistrationOperations.createAsAdmin.internalCall({
            params: { eventId },
            data: { userId },
        })
    ))
    return { eventId, variant, registrations }
}

describe('saving an event with its registration', () => {
    test('creates variants and quotas in the order given', async () => {
        const eventId = await createEvent('Lager alt')

        await save(eventId, {
            variants: [
                {
                    name: 'Vanlig',
                    ...period,
                    quotas: [{ name: 'Første', places: 5, ...open }, { name: 'Andre', places: 3, ...open }],
                },
                { name: 'VIP', ...period, quotas: [{ name: 'Påmelding', places: 2, ...open }] },
            ],
        })

        const variants = await variantsOf(eventId)
        expect(variants.map(variant => variant.name)).toEqual(['Vanlig', 'VIP'])
        expect(variants[0].quotas.map(quota => quota.name)).toEqual(['Første', 'Andre'])
    })

    test('keeps the map and the company it leaves out, and takes away those that are null', async () => {
        const eventId = await createEvent('Har et kart')
        const { id: companyId } = await prisma.company.create({ data: { name: 'Kart AS', description: '' } })
        const mapAndCompany = () => prisma.event.findUniqueOrThrow({
            where: { id: eventId },
            select: { companyId: true, locationMap: { select: { latitude: true, longitude: true } } },
        })

        await save(eventId, { companyId, locationMap: { provider: 'OPENSTREETMAP', latitude: 63, longitude: 10 } })
        await save(eventId, { location: 'Realfagbygget' })
        expect(await mapAndCompany()).toEqual({ companyId, locationMap: { latitude: 63, longitude: 10 } })

        await save(eventId, { locationMap: { provider: 'OPENSTREETMAP', latitude: 60, longitude: 11 } })
        expect(await mapAndCompany()).toEqual({ companyId, locationMap: { latitude: 60, longitude: 11 } })

        await save(eventId, { companyId: null, locationMap: null })
        expect(await mapAndCompany()).toEqual({ companyId: null, locationMap: null })
    })

    test('reorders, renames and removes what the save leaves out', async () => {
        const eventId = await createEvent('Endrer alt')
        await save(eventId, {
            variants: [{
                name: 'Vanlig',
                ...period,
                quotas: [
                    { name: 'Første', places: 5, ...open },
                    { name: 'Andre', places: 3, ...open },
                    { name: 'Tredje', places: 1, ...open },
                ],
            }],
        })
        const [variant] = await variantsOf(eventId)
        const [first, second, third] = variant.quotas

        await save(eventId, {
            variants: [{
                id: variant.id,
                name: 'Nytt navn',
                ...period,
                quotas: [
                    { id: third.id, name: 'Tredje', places: 9, ...open },
                    { id: first.id, name: 'Første', places: 5, ...open },
                ],
            }],
        })

        const [saved] = await variantsOf(eventId)
        expect(saved.name).toBe('Nytt navn')
        expect(saved.quotas.map(quota => [quota.name, quota.places])).toEqual([['Tredje', 9], ['Første', 5]])
        expect(await prisma.visibility.findUnique({ where: { id: second.visibilityId } })).toBeNull()
    })

    test('saves who may register through a quota', async () => {
        const { eventId, variant } = await createEventWithQueue('Bytter hvem')
        const requirements = [{ conditions: [activeMembersOf(groupId)] }]

        await save(eventId, {
            variants: [{
                id: variant.id,
                name: 'Påmelding',
                ...period,
                quotas: [{ id: variant.quotas[0].id, name: 'Alle', places: 1, visibilityRequirements: requirements }],
            }],
        })

        const matrix = await eventQuotaOperations.visibility.readMatrix.internalCall({
            implementationParams: { id: variant.quotas[0].id },
        })
        expect(matrix.requirements[0].conditions[0]).toMatchObject({ groupId })
    })

    test('promotes from the waiting list when the places grow, and says so', async () => {
        const { eventId, variant, registrations } = await createEventWithQueue('Flere plasser')
        notifySpy.mockClear()

        await save(eventId, {
            variants: [{
                id: variant.id,
                name: 'Påmelding',
                ...period,
                quotas: [{ id: variant.quotas[0].id, name: 'Alle', places: 2, ...open }],
            }],
        })

        const states = await prisma.eventRegistration.findMany({
            where: { id: { in: registrations.map(registration => registration.id) } },
            select: { state: true },
        })
        expect(states.map(registration => registration.state)).toEqual(['IN_QUOTA', 'IN_QUOTA'])
        expect(notifySpy).toHaveBeenCalledTimes(1)
    })

    test('keeps the info of a variant, and drops it when left empty', async () => {
        const id = await createEvent('Pulje med info')
        const variant = { name: 'Pulje 1', ...period, takesPayment: false, quotas: [{ name: 'Alle', places: 5, ...open }] }

        await save(id, { variants: [{ ...variant, description: 'Møt opp kl. 17:00' }] })
        const { variants } = await eventOperations.read.internalCall({ params: { id } })
        expect(variantSetupsOf(variants)[0].description).toBe('Møt opp kl. 17:00')

        await save(id, { variants: [{ ...variant, id: variants[0].id, description: '  ' }] })
        const after = await eventOperations.read.internalCall({ params: { id } })
        expect(after.variants[0].description).toBeNull()
    })

    test('keeps moving unpaid registrations back through the form', async () => {
        const id = await createEvent('Flytter ubetalte')
        await save(id, {
            variants: [{
                name: 'Påmelding',
                ...period,
                takesPayment: true,
                price: 100,
                paymentStart: period.registrationStart,
                paymentEnd: period.registrationEnd,
                requeueUnpaidRegistrations: true,
                quotas: [{ name: 'Alle', places: 5, ...open }],
            }],
        })

        const { variants } = await eventOperations.read.internalCall({ params: { id } })
        expect(variantSetupsOf(variants)[0].requeueUnpaidRegistrations).toBe(true)
    })

    test('refuses no price for a variant that takes payment, and keeps the price', async () => {
        const id = await createEvent('Tømt pris')
        const paid = {
            name: 'Påmelding',
            ...period,
            takesPayment: true,
            price: 100,
            paymentStart: period.registrationStart,
            paymentEnd: period.registrationEnd,
            quotas: [{ name: 'Alle', places: 5, ...open }],
        }
        await save(id, { variants: [paid] })
        const { variants } = await eventOperations.read.internalCall({ params: { id } })
        const [setup] = variantSetupsOf(variants)

        await expect(save(id, { variants: [{ ...setup, price: 0 }] })).rejects.toThrow(Smorekopp)
        // As the form holds a price field that was emptied.
        await expect(save(id, { variants: [{ ...setup, price: undefined }] })).rejects.toThrow(Smorekopp)
        expect((await variantsOf(id))[0].price).toBe(10000)
    })

    test('saves a variant that takes no payment without a price or a period, whatever its hidden fields hold', async () => {
        const id = await createEvent('Skjult betaling')
        // As the form holds the fields of a payment turned on, made invalid and turned off again. An
        // emptied date is no instant, which reaches the server as null.
        const hiddenPayment = { price: -5, paymentStart: new Date(NaN), paymentEnd: null }

        await save(id, {
            variants: [{ name: 'Påmelding', ...period, ...hiddenPayment, quotas: [{ name: 'Alle', places: 5, ...open }] }],
        })

        expect((await variantsOf(id))[0]).toMatchObject({
            takesPayment: false, price: null, paymentStart: null, paymentEnd: null,
        })
    })

    test('refuses a negative price or an emptied payment date of a variant that takes payment', async () => {
        const id = await createEvent('Ugyldig betaling')
        const paid = {
            name: 'Påmelding',
            ...period,
            takesPayment: true,
            price: 100,
            paymentStart: period.registrationStart,
            paymentEnd: period.registrationEnd,
            quotas: [{ name: 'Alle', places: 5, ...open }],
        }
        const refusedAt = (key: string, message: string) => ({
            parseError: { error: { issues: [{ path: ['variants', 0, key], message }] } },
        })

        await expect(save(id, { variants: [{ ...paid, price: -5 }] }))
            .rejects.toMatchObject(refusedAt('price', 'Prisen kan ikke være negativ'))
        await expect(save(id, { variants: [{ ...paid, paymentStart: new Date(NaN) }] }))
            .rejects.toMatchObject(refusedAt('paymentStart', 'Betalingsstart er ugyldig'))
        await expect(save(id, { variants: [{ ...paid, paymentEnd: null }] }))
            .rejects.toMatchObject(refusedAt('paymentEnd', 'Betalingsslutt er ugyldig'))
        expect(await variantsOf(id)).toHaveLength(0)
    })

    test('refuses an emptied start or end, and keeps them', async () => {
        const id = await createEvent('Tømt tid')
        const before = await prisma.event.findUniqueOrThrow({ where: { id } })

        // As a required date field writes one that was emptied.
        await expect(save(id, { eventStart: new Date(NaN) })).rejects.toThrow(Smorekopp)
        await expect(save(id, { eventEnd: new Date(NaN) })).rejects.toThrow(Smorekopp)
        expect(await prisma.event.findUniqueOrThrow({ where: { id } })).toMatchObject({
            eventStart: before.eventStart,
            eventEnd: before.eventEnd,
        })
    })

    test('judges who sees the event by the quotas the same save leaves it with', async () => {
        const eventId = await createEvent('Sees gjennom kvoter')
        await eventOperations.setPublished.internalCall({ params: { id: eventId }, data: { published: true } })
        const throughQuotas = { canBeViewedBy: 'CAN_REGISTER' as const }

        await expect(save(eventId, throughQuotas)).rejects.toThrow(Smorekopp)
        await save(eventId, {
            ...throughQuotas,
            variants: [{ name: 'Påmelding', ...period, quotas: [{ name: 'Alle', places: 0, ...open }] }],
        })
        expect(await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).toMatchObject(throughQuotas)

        await save(eventId, { canBeViewedBy: 'ALL', variants: [] })
        expect(await variantsOf(eventId)).toHaveLength(0)
    })

    test('leaves out what was not sent', async () => {
        const { eventId } = await createEventWithQueue('Bare navnet')

        await save(eventId, { name: 'Nytt navn på det' })

        expect(await variantsOf(eventId)).toHaveLength(1)
    })
})

describe('a save of what is already saved', () => {
    test('writes only what changed', async () => {
        const { eventId, variant } = await createEventWithQueue('Lagres igjen')
        const quotaId = variant.quotas[0].id
        const requirements = [{ conditions: [activeMembersOf(groupId)] }]
        const setupWith = (places: number, visibilityRequirements = requirements) => ({
            adminRequirements: requirements,
            variants: [{
                id: variant.id,
                name: 'Påmelding',
                ...period,
                quotas: [{ id: quotaId, name: 'Alle', places, visibilityRequirements }],
            }],
        })
        const stored = async () => {
            const event = await prisma.event.findUniqueOrThrow({
                where: { id: eventId },
                select: { visibilityAdmin: { select: { requirements: { select: { id: true } } } } },
            })
            const quota = await prisma.eventQuota.findUniqueOrThrow({
                where: { id: quotaId },
                select: { updatedAt: true, visibility: { select: { requirements: { select: { id: true } } } } },
            })
            const { updatedAt } = await prisma.eventVariant.findUniqueOrThrow({ where: { id: variant.id } })
            return {
                variant: updatedAt,
                quota: quota.updatedAt,
                whoRegisters: quota.visibility.requirements,
                whoAdministrates: event.visibilityAdmin.requirements,
            }
        }
        await save(eventId, setupWith(1))
        const first = await stored()

        await save(eventId, { name: 'Lagret igjen', ...setupWith(1) })
        expect(await stored()).toEqual(first)

        await save(eventId, setupWith(2))
        const morePlaces = await stored()
        expect(morePlaces.quota.getTime()).toBeGreaterThan(first.quota.getTime())
        expect({ ...morePlaces, quota: first.quota }).toEqual(first)

        await save(eventId, setupWith(2, []))
        expect(await stored()).toEqual({ ...morePlaces, whoRegisters: [] })
    })
})

describe('a refused save', () => {
    test('saves nothing when a quota with registrants is left out', async () => {
        const { eventId, variant } = await createEventWithQueue('Skal ikke endres')

        await expect(save(eventId, {
            name: 'Dette skal ikke lagres',
            variants: [{ id: variant.id, name: 'Påmelding', ...period, quotas: [] }],
        })).rejects.toThrow(Smorekopp)

        const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } })
        expect(event.name).toBe('Skal ikke endres')
        expect((await variantsOf(eventId))[0].quotas).toHaveLength(1)
    })

    test('refuses a variant with registrants being left out', async () => {
        const { eventId } = await createEventWithQueue('Variant blir')

        await expect(save(eventId, { variants: [] })).rejects.toThrow(Smorekopp)
        expect(await variantsOf(eventId)).toHaveLength(1)
    })

    test('refuses ids of another event', async () => {
        const { variant } = await createEventWithQueue('Eier varianten')
        const otherId = await createEvent('Annet arrangement')

        await expect(save(otherId, {
            variants: [{ id: variant.id, name: 'Stjålet', ...period, quotas: [] }],
        })).rejects.toThrow(Smorekopp)
    })

    test('refuses invalid variants, and leaves the rest', async () => {
        const eventId = await createEvent('Ugyldig periode')

        await expect(save(eventId, {
            name: 'Dette skal ikke lagres',
            variants: [{
                name: 'Baklengs',
                ...period,
                registrationStart: new Date(Date.now() + HOUR),
                registrationEnd: new Date(Date.now() - HOUR),
                quotas: [],
            }],
        })).rejects.toThrow(Smorekopp)

        expect((await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).name).toBe('Ugyldig periode')
    })
})

describe('a save based on the event as it was', () => {
    const updatedAtOf = async (id: number) => (await prisma.event.findUniqueOrThrow({ where: { id } })).updatedAt

    test('is refused once the event has been saved since, and saves nothing', async () => {
        const { eventId, variant } = await createEventWithQueue('Lest for lenge siden')
        const basedOnUpdatedAt = await updatedAtOf(eventId)

        await save(eventId, { name: 'Lagret av en annen', basedOnUpdatedAt })
        await expect(save(eventId, {
            name: 'Lagret for sent',
            variants: [{ id: variant.id, name: 'Påmelding', ...period, quotas: [] }],
            basedOnUpdatedAt,
        })).rejects.toThrow(Smorekopp)

        expect((await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).name).toBe('Lagret av en annen')
        expect((await variantsOf(eventId))[0].quotas).toHaveLength(1)
        await expect(save(eventId, { name: 'Lagret i tide', basedOnUpdatedAt: await updatedAtOf(eventId) }))
            .resolves.toMatchObject({ name: 'Lagret i tide' })
    })

    test('from a form opened before the event was published is refused', async () => {
        const { eventId } = await createEventWithQueue('Publisert i mellomtiden')
        const basedOnUpdatedAt = await updatedAtOf(eventId)
        await eventOperations.setPublished.internalCall({ params: { id: eventId }, data: { published: true } })

        await expect(save(eventId, { name: 'Fra det gamle skjemaet', basedOnUpdatedAt }))
            .rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })
    })

    test('is told apart by every save, whatever it changes, and not by someone registering', async () => {
        const { eventId, variant } = await createEventWithQueue('Hva flytter tiden')
        const quota = variant.quotas[0]
        const before = await updatedAtOf(eventId)

        await save(eventId, {
            variants: [{
                id: variant.id,
                name: 'Påmelding',
                ...period,
                quotas: [{ id: quota.id, name: 'Alle', places: 2, ...open }],
            }],
        })
        const afterVariants = await updatedAtOf(eventId)
        expect(afterVariants.getTime()).toBeGreaterThan(before.getTime())

        await save(eventId, { adminRequirements: [{ conditions: [activeMembersOf(groupId)] }] })
        const afterAdministrators = await updatedAtOf(eventId)
        expect(afterAdministrators.getTime()).toBeGreaterThan(afterVariants.getTime())

        await eventRegistrationOperations.createAsAdmin.internalCall({
            params: { eventId },
            data: { userId: userIds[2] },
        })
        expect(await updatedAtOf(eventId)).toEqual(afterAdministrators)
    })

    test('is read from the form as the date it sends', async () => {
        const eventId = await createEvent('Fra skjemaet')
        const data = { name: 'Navn fra skjemaet', basedOnUpdatedAt: await updatedAtOf(eventId) }

        await expect(eventOperations.saveSetup.internalCall({ params: { id: eventId }, data }))
            .resolves.toMatchObject({ name: 'Navn fra skjemaet' })
        await expect(eventOperations.saveSetup.internalCall({ params: { id: eventId }, data }))
            .rejects.toThrow(Smorekopp)
    })
})

describe('who administrates, and the account', () => {
    test('replaces who administrates the event', async () => {
        const eventId = await createEvent('Nye admins')
        const other = await prisma.group.create({
            data: {
                groupType: 'MANUAL_GROUP',
                order: currentOrder,
                manualGroup: { create: { name: 'other savers', shortName: 'osavers' } },
            },
        })

        await save(eventId, { adminRequirements: [{ conditions: [activeMembersOf(other.id)] }] })

        const matrix = await eventOperations.adminVisibility.readMatrix.internalCall({
            implementationParams: { id: eventId },
        })
        expect(matrix.requirements[0].conditions[0]).toMatchObject({ groupId: other.id })
    })

    test('is read by those who see the event, and refused to the rest', async () => {
        const eventId = await createEvent('Hvem administrerer')
        const bystanders = await prisma.group.create({
            data: {
                groupType: 'MANUAL_GROUP',
                order: currentOrder,
                manualGroup: { create: { name: 'bystanders', shortName: 'bystanders' } },
            },
        })
        const memberOf = (id: number) => testSession({
            memberships: [{ groupId: id, order: currentOrder, active: true, admin: false }],
        })
        const readAs = (session: ReturnType<typeof testSession>) => eventOperations.adminVisibility.readMatrix({
            implementationParams: { id: eventId },
            session,
        })

        await expect(readAs(memberOf(groupId)))
            .resolves.toEqual({ requirements: [{ conditions: [activeMembersOf(groupId)] }] })
        await expect(readAs(memberOf(bystanders.id))).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        await expect(readAs(testSession({}))).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
    })

    test('saves the rest too when the one saving hands the event to others', async () => {
        const eventId = await createEvent('Gis bort')
        const other = await prisma.group.create({
            data: {
                groupType: 'MANUAL_GROUP',
                order: currentOrder,
                manualGroup: { create: { name: 'heirs', shortName: 'heirs' } },
            },
        })
        const administrator = testSession({
            user: null,
            permissions: [],
            memberships: [{ groupId, order: currentOrder, active: true, admin: false }],
        })

        await eventOperations.saveSetup({
            params: { id: eventId },
            data: { name: 'Gitt videre', adminRequirements: [{ conditions: [activeMembersOf(other.id)] }] },
            session: administrator,
        })

        expect((await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).name).toBe('Gitt videre')
        await expect(eventOperations.saveSetup({
            params: { id: eventId }, data: { name: 'For sent' }, session: administrator,
        })).rejects.toThrow(Smorekopp)
    })

    test('takes access to the account to link it, on top of administrating the event', async () => {
        const eventId = await createEvent('Konto kreves')
        const owner = await prisma.group.create({
            data: {
                groupType: 'MANUAL_GROUP',
                order: currentOrder,
                manualGroup: { create: { name: 'account owners', shortName: 'aowners' } },
            },
        })
        const account = await ledgerAccountOperations.create.internalCall({
            data: { name: 'somebody elses', groupIds: [owner.id] },
        })
        const administrator = testSession({
            user: null,
            permissions: [],
            memberships: [{ groupId, order: currentOrder, active: true, admin: false }],
        })

        await expect(eventOperations.saveSetup({
            params: { id: eventId },
            data: { ledgerAccountSelection: account.id },
            session: administrator,
        })).rejects.toThrow(Smorekopp)

        await expect(save(eventId, { ledgerAccountSelection: account.id }))
            .resolves.toMatchObject({ ledgerAccountId: account.id })
    })

    test('an account left unpicked leaves the link as it is', async () => {
        const eventId = await createEvent('Konto står')
        const data = { ledgerAccountSelection: null }
        await expect(eventOperations.saveSetup.internalCall({ params: { id: eventId }, data }))
            .resolves.toMatchObject({ ledgerAccountId: null })
    })
})

describe('the kind of an event', () => {
    const kindOf = async (id: number) => (await prisma.event.findUniqueOrThrow({ where: { id } })).kind

    test('is the one the event is created as, which must be given', async () => {
        expect(await kindOf(await createEvent('Et vanlig arrangement'))).toBe('ORDINARY')

        const visibilityAdminRequirements = [{ conditions: [activeMembersOf(groupId)] }]
        const presentation = await eventOperations.create.internalCall({
            params: {},
            data: { name: 'En bedriftspresentasjon', kind: 'COMPANY_PRESENTATION', visibilityAdminRequirements },
        })
        expect(presentation.kind).toBe('COMPANY_PRESENTATION')

        const withoutKind = eventOperations.create.dataSchema
            ?.safeParse({ name: 'Uten type', visibilityAdminRequirements })
        expect(withoutKind?.error?.issues.map(issue => issue.path[0])).toContain('kind')
    })

    test('is not changed by a save', async () => {
        const id = await createEvent('Blir det det var')
        const dataWithKind = { name: 'Blir det det var, med nytt navn', kind: 'COMPANY_PRESENTATION' }
        await save(id, dataWithKind)

        const event = await prisma.event.findUniqueOrThrow({ where: { id } })
        expect(event.name).toBe('Blir det det var, med nytt navn')
        expect(event.kind).toBe('ORDINARY')
    })
})

describe('the company of an event', () => {
    const companyNameOf = async (id: number) => (
        await eventOperations.read.internalCall({ params: { id } })
    ).company?.name ?? null
    const createCompany = (name: string) => prisma.company.create({ data: { name, description: '' } })

    test.each(Object.values(EventKind))('of the kind %s is kept through a save, and lost when cleared', async kind => {
        const company = await createCompany(`Selskap for ${kind}`)
        const { id } = await eventOperations.create.internalCall({
            params: {},
            data: {
                kind,
                name: `Med selskap, ${kind}`,
                companyId: company.id,
                visibilityAdminRequirements: [{ conditions: [activeMembersOf(groupId)] }],
            },
        })
        expect(await companyNameOf(id)).toBe(company.name)

        await save(id, { name: `Med selskap, ${kind}, omdøpt` })
        expect(await companyNameOf(id)).toBe(company.name)

        await save(id, { companyId: null })
        expect(await companyNameOf(id)).toBeNull()
    })

    test('is set and changed by a save', async () => {
        const [first, second] = await Promise.all([createCompany('Første selskap'), createCompany('Andre selskap')])
        const id = await createEvent('Selskapet byttes')

        await save(id, { companyId: first.id })
        expect(await companyNameOf(id)).toBe(first.name)
        await save(id, { companyId: second.id })
        expect(await companyNameOf(id)).toBe(second.name)
    })

    test('is gone from its events when the company is deleted, and the events stay', async () => {
        const company = await createCompany('Selskap som legges ned')
        const id = await createEvent('Overlever selskapet')
        await save(id, { companyId: company.id })

        await companyOperations.destroy.internalCall({ params: { id: company.id } })

        expect(await companyNameOf(id)).toBeNull()
    })

    test('that does not exist is refused, and the event keeps none', async () => {
        const gone = await createCompany('Selskap som aldri var')
        await prisma.company.delete({ where: { id: gone.id } })
        const id = await createEvent('Selskapet finnes ikke')

        await expect(save(id, { companyId: gone.id })).rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })
        expect(await companyNameOf(id)).toBeNull()
    })

    test('is on the lists of coming and past events', async () => {
        const company = await createCompany('Selskap på listene')
        const createAt = (name: string, eventStart: Date) => eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name,
                eventStart,
                eventEnd: new Date(eventStart.getTime() + 2 * HOUR),
                companyId: company.id,
                visibilityAdminRequirements: [{ conditions: [activeMembersOf(groupId)] }],
            },
        })
        const coming = await createAt('På listen, kommende', new Date(Date.now() + 48 * HOUR))
        const past = await createAt('På listen, forbi', new Date(Date.now() - 48 * HOUR))
        const shown = { id: company.id, name: company.name, logoImage: null }

        const current = await eventOperations.readManyCurrent.internalCall({
            params: { tags: null, kinds: ['ORDINARY'], name: 'På listen' },
        })
        const archived = await eventOperations.readManyArchivedPage.internalCall({
            params: {
                paging: {
                    page: { page: 0, pageSize: 50, cursor: null },
                    details: { name: 'På listen', kinds: ['ORDINARY'], tags: null },
                },
            },
        })
        expect(current.find(event => event.id === coming.id)?.company).toEqual(shown)
        expect(archived.find(event => event.id === past.id)?.company).toEqual(shown)
    })

    test('is shown to a visitor by its name and logo, and nothing else of it', async () => {
        const company = await prisma.company.create({
            data: {
                name: 'Selskap for alle',
                description: 'Bare for COMPANY_USE',
                website: 'https://selskap.no',
                sponsorTier: 'MAIN',
            },
        })
        const logo = await companyOperations.updateLogo.internalCall({
            params: { id: company.id },
            data: { imageFile: new File([svgLogo], 'logo.svg', { type: 'image/svg+xml' }) },
        })
        const id = await createEvent('Åpent med selskap')
        await save(id, { companyId: company.id })
        await eventOperations.setPublished.internalCall({ params: { id }, data: { published: true } })

        const event = await eventOperations.read({ params: { id }, session: testSession({}) })

        expect(event.company).toEqual({
            id: company.id,
            name: company.name,
            logoImage: expect.objectContaining({ id: logo.id }),
        })
    })

    describe('is put on an event only with COMPANY_USE, while keeping or clearing it takes no more', () => {
        let user: UserFiltered
        beforeAll(async () => {
            user = await userOperations.create.internalCall({
                data: {
                    email: 'event-save-company@omega.ntnu.no',
                    firstname: 'Test',
                    lastname: 'Testesen',
                    username: 'event-save-company',
                    emailVerified: new Date().toISOString(),
                },
            })
        })
        const sessionWith = (permissions: Permission[]) => testSession({
            user,
            permissions,
            memberships: [{ groupId, order: currentOrder, active: true, admin: false }],
        })
        const createStoredAndOther = async (eventName: string) => {
            const [stored, other] = await Promise.all([
                createCompany(`${eventName}, den som står`),
                createCompany(`${eventName}, den som kommer`),
            ])
            const id = await createEvent(eventName)
            await save(id, { companyId: stored.id })
            return { id, stored, other }
        }

        test('through saveSetup', async () => {
            const { id, stored, other } = await createStoredAndOther('Selskap gjennom saveSetup')
            const writeAs = (permissions: Permission[], companyId: number | null) => eventOperations.saveSetup({
                params: { id },
                data: { companyId },
                session: sessionWith(permissions),
            })

            await expect(writeAs([], other.id)).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })
            expect(await companyNameOf(id)).toBe(stored.name)

            await writeAs([], stored.id)
            expect(await companyNameOf(id)).toBe(stored.name)

            await writeAs([], null)
            expect(await companyNameOf(id)).toBeNull()

            await writeAs(['COMPANY_USE'], other.id)
            expect(await companyNameOf(id)).toBe(other.name)
        })

        test('through create', async () => {
            const company = await createCompany('Selskap fra start')
            const createAs = (
                permissions: Permission[],
                name: string,
                companyId?: number | null,
            ) => eventOperations.create({
                params: { createdById: user.id },
                data: {
                    kind: 'ORDINARY',
                    name,
                    companyId,
                    visibilityAdminRequirements: [{ conditions: [activeMembersOf(groupId)] }],
                },
                session: sessionWith(['EVENT_CREATE', ...permissions]),
            })

            await expect(createAs([], 'Uten rett, med selskap', company.id))
                .rejects.toMatchObject({ errorCode: 'UNAUTHORIZED' })

            const { id: withoutCompany } = await createAs([], 'Uten rett, uten selskap')
            const { id: clearedCompany } = await createAs([], 'Uten rett, selskap null', null)
            const { id: withCompany } = await createAs(['COMPANY_USE'], 'Med rett, med selskap', company.id)
            expect(await companyNameOf(withoutCompany)).toBeNull()
            expect(await companyNameOf(clearedCompany)).toBeNull()
            expect(await companyNameOf(withCompany)).toBe(company.name)
        })
    })
})

describe('the cover image and the paragraph of an event', () => {
    const administrator = () => testSession({ memberships: [{ groupId, order: currentOrder, active: true, admin: false }] })
    const renameCoverImage = (eventId: number, cmsImageId: number) => eventOperations.updateCmsCoverImage({
        implementationParams: { eventId },
        params: { cmsImageId },
        data: { name: 'Nytt navn' },
        session: administrator(),
    })
    const writeParagraph = (eventId: number, paragraphId: number) => eventOperations.updateParagraphContent({
        implementationParams: { eventId },
        params: { paragraphId },
        data: { markdown: 'Ny tekst' },
        session: administrator(),
    })
    const cmsOf = (eventId: number) => prisma.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { coverImage: true, paragraph: true },
    })

    test('are changed by the administrators of the event', async () => {
        const id = await createEvent('Egen forside')
        const { coverImage, paragraph } = await cmsOf(id)

        await renameCoverImage(id, coverImage.id)
        await writeParagraph(id, paragraph.id)

        expect(await cmsOf(id)).toMatchObject({ coverImage: { name: 'Nytt navn' }, paragraph: { contentMd: 'Ny tekst' } })
    })

    test('are not changed by those who administrate another event', async () => {
        const own = await createEvent('Mitt arrangement')
        const other = await createEvent('Noen andres arrangement')
        await save(other, { adminRequirements: [{ conditions: [] }] })
        const before = await cmsOf(other)

        await expect(renameCoverImage(other, before.coverImage.id)).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        await expect(writeParagraph(other, before.paragraph.id)).rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        await expect(renameCoverImage(own, before.coverImage.id)).rejects.toMatchObject({ errorCode: 'DISSALLOWED' })
        await expect(writeParagraph(own, before.paragraph.id)).rejects.toMatchObject({ errorCode: 'DISSALLOWED' })

        expect(await cmsOf(other)).toEqual(before)
    })
})
