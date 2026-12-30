import { cabinProductCapabilities } from '@/capabilities/cabin/product/capabilities'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { imageDataFieldSchemas } from '@/services/images/subservice/schemas'
import { interestGroupDataFieldSchemas } from '@/services/groups/interestGroups/schemas'
import { manualGroupDataFieldSchemas } from '@/services/groups/manualGroups/schemas'
import { omegaMembershipGroupCapabilities } from '@/capabilities/groups/omegaMembershipGroups/capabilities'
import { ombulDataFieldSchemas } from '@/services/ombul/schemas'
import { studyProgrammeDataFieldSchemas } from '@/services/groups/studyProgrammes/schemas'
import { parseData } from '@/services/parseData'
import { expect, test } from '@jest/globals'
import type { z } from 'zod'

test('an album is refused in Norwegian', () => {
    const { createCollection, imageCollection: { updateCollection } } = dynamicImageCapabilities
    for (const { data } of [createCollection, updateCollection]) {
        expect(messagesOf(data, { collectionName: 'a', collectionDescription: '' })).toMatchObject({
            collectionName: ['Må være minst 2 tegn'],
            collectionDescription: ['Må være minst 2 tegn'],
        })
        expect(messagesOf(data, { collectionName: 'a'.repeat(41), collectionDescription: 'a'.repeat(501) })).toMatchObject({
            collectionName: ['Kan være høyst 40 tegn'],
            collectionDescription: ['Kan være høyst 500 tegn'],
        })
    }
})

test('a notification is refused in Norwegian', () => {
    const { data } = notificationChannelContract.createNotification
    expect(messagesOf(data, { title: '', message: 'Hei', url: `/${'a'.repeat(2048)}` })).toEqual({
        title: ['Må være minst 2 tegn'],
        message: ['Må være minst 10 tegn'],
        url: ['Kan være høyst 2048 tegn'],
    })
})

test('the passwords and the allergies of one who registers are refused in Norwegian', () => {
    const { data } = userCapabilities.register
    expect(messagesOf(data, { password: 'a'.repeat(12), confirmPassword: '', acceptedTerms: true })).toEqual({
        confirmPassword: ['Må være minst 12 tegn'],
    })
    expect(messagesOf(data, {
        password: 'a'.repeat(51),
        confirmPassword: 'a'.repeat(51),
        allergies: 'a'.repeat(151),
        acceptedTerms: true,
    })).toEqual({
        password: ['Kan være høyst 50 tegn'],
        confirmPassword: ['Kan være høyst 50 tegn'],
        allergies: ['Kan være høyst 150 tegn'],
    })
})

test('a phone number is refused with the same sentence at registration as on the profile', () => {
    const { register, updateProfile } = userCapabilities
    for (const mobile of ['123', '1 2 3', '12-34-56-78', '123\t45678', ' ', 'nei']) {
        const refused = messagesOf(register.data, {
            password: 'a'.repeat(12),
            confirmPassword: 'a'.repeat(12),
            acceptedTerms: true,
            mobile,
        })
        expect(refused).toEqual({ mobile: ['Skriv kun tall, uten mellomrom.'] })
        expect(refused).toEqual(messagesOf(updateProfile.data, { mobile }))
    }
})

test('a profile is refused in Norwegian', () => {
    const tooLong = 'a'.repeat(151)
    const { data } = userCapabilities.updateProfile
    expect(messagesOf(data, { allergies: tooLong, relationshipStatusText: tooLong })).toEqual({
        allergies: ['Kan være høyst 150 tegn'],
        relationshipStatusText: ['Kan være høyst 150 tegn'],
    })
})

test('a cabin product is refused in Norwegian', () => {
    const { data } = cabinProductCapabilities.create
    const amountMessages = (amount: unknown) => messagesOf(data, { type: 'BED', name: 'Seng', amount }).amount

    expect(messagesOf(data, { type: 'BED', name: '' }).name).toEqual(['Må være minst 2 tegn'])
    expect(amountMessages(undefined)).toEqual(['Antallet må fylles ut'])
    expect(amountMessages(null)).toEqual(['Antallet må fylles ut'])
    expect(amountMessages(1.5)).toEqual(['Antallet må være et heltall'])
    expect(amountMessages(-1)).toEqual(['Antallet kan ikke være negativt'])
})

test('the price of a cabin product is refused in Norwegian', () => {
    const { data } = cabinProductCapabilities.createPrice
    const empty = { description: '', cronInterval: '* * *' }

    for (const unset of [undefined, null]) {
        expect(messagesOf(data, { ...empty, price: unset, memberShare: unset })).toEqual({
            price: ['Prisen må fylles ut'],
            memberShare: ['Medlemsandelen må fylles ut'],
            pricePeriodId: ['Velg en prisperiode'],
        })
    }
    for (const memberShare of [-1, 101]) {
        expect(messagesOf(data, {
            description: 'a'.repeat(21), price: -1, cronInterval: 'x * *', memberShare, pricePeriodId: 1,
        })).toEqual({
            description: ['Kan være høyst 20 tegn'],
            price: ['Prisen kan ikke være negativ'],
            cronInterval: ['Cron-uttrykket er ugyldig. Det kan bare inneholde tall, *, -, / og komma.'],
            memberShare: ['Medlemsandelen må være mellom 0 og 100'],
        })
    }
})

test('an order left out or emptied is refused in Norwegian', () => {
    const { data } = omegaMembershipGroupCapabilities.updateUserOrder
    for (const order of [undefined, null]) expect(messagesOf(data, { order })).toEqual({ order: ['Må fylles ut'] })
})

test.each([
    ['the name of a manual group', manualGroupDataFieldSchemas.shape.name, 'Må fylles ut'],
    ['the short name of a manual group', manualGroupDataFieldSchemas.shape.shortName, 'Må fylles ut'],
    ['the name of a study programme', studyProgrammeDataFieldSchemas.shape.name, 'Må fylles ut'],
    ['the code of a study programme', studyProgrammeDataFieldSchemas.shape.code, 'Må fylles ut'],
    ['the name of an interest group', interestGroupDataFieldSchemas.shape.name, 'Navn må ha minst 3 tegn'],
    ['the name of an ombul', ombulDataFieldSchemas.shape.name, 'Må være minst 2 tegn'],
    ['the name of an album', imageDataFieldSchemas.shape.collectionName, 'Må være minst 2 tegn'],
    ['the description of an album', imageDataFieldSchemas.shape.collectionDescription, 'Må være minst 2 tegn'],
])('%s is counted without the spaces around it', (_, schema, tooShort) => {
    expect(parseData(schema, '     ').error?.issues.map(({ message }) => message)).toEqual([tooShort])
    expect(parseData(schema, '  Navn  ').data).toBe('Navn')
})

function messagesOf(schema: z.ZodTypeAny, values: unknown): Record<string, string[] | undefined> {
    return parseData(schema, values).error?.flatten().fieldErrors ?? {}
}
