import { cabinProductCapabilities } from '@/capabilities/cabin/product/capabilities'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { parseData } from '@/services/parseData'
import { expect, test } from '@jest/globals'
import type { z } from 'zod'

test('an album is refused in Norwegian', () => {
    const { createCollection, imageCollection: { updateCollection } } = dynamicImageCapabilities
    for (const { data } of [createCollection, updateCollection]) {
        expect(messagesOf(data, { collectionName: 'a', collectionDescription: '' })).toMatchObject({
            collectionName: ['Minimum lengde er 2 tegn'],
            collectionDescription: ['Minimum lengde er 2 tegn'],
        })
        expect(messagesOf(data, { collectionName: 'a'.repeat(41), collectionDescription: 'a'.repeat(501) })).toMatchObject({
            collectionName: ['Maks lengde er 40 tegn'],
            collectionDescription: ['Maks lengde er 500 tegn'],
        })
    }
})

test('a notification is refused in Norwegian', () => {
    const { data } = notificationChannelContract.createNotification
    expect(messagesOf(data, { title: '', message: 'Hei', url: `/${'a'.repeat(2048)}` })).toEqual({
        title: ['Minimum lengde er 2 tegn'],
        message: ['Minimum lengde er 10 tegn'],
        url: ['Maks lengde er 2048 tegn'],
    })
})

test('the passwords and the allergies of one who registers are refused in Norwegian', () => {
    const { data } = userCapabilities.register
    expect(messagesOf(data, { password: 'a'.repeat(12), confirmPassword: '', acceptedTerms: true })).toEqual({
        confirmPassword: ['Minimum lengde er 12 tegn'],
    })
    expect(messagesOf(data, {
        password: 'a'.repeat(51),
        confirmPassword: 'a'.repeat(51),
        allergies: 'a'.repeat(151),
        acceptedTerms: true,
    })).toEqual({
        password: ['Maks lengde er 50 tegn'],
        confirmPassword: ['Maks lengde er 50 tegn'],
        allergies: ['Maks lengde er 150 tegn'],
    })
})

test('a profile is refused in Norwegian', () => {
    const tooLong = 'a'.repeat(151)
    const { data } = userCapabilities.updateProfile
    expect(messagesOf(data, { allergies: tooLong, relationshipStatusText: tooLong })).toEqual({
        allergies: ['Maks lengde er 150 tegn'],
        relationshipStatusText: ['Maks lengde er 150 tegn'],
    })
})

test('a cabin product is refused in Norwegian', () => {
    const { data } = cabinProductCapabilities.create
    const amountMessages = (amount: unknown) => messagesOf(data, { type: 'BED', name: 'Seng', amount }).amount

    expect(messagesOf(data, { type: 'BED', name: '' }).name).toEqual(['Minimum lengde er 2 tegn'])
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
            description: ['Maks lengde er 20 tegn'],
            price: ['Prisen kan ikke være negativ'],
            cronInterval: ['Cron-uttrykket er ugyldig. Det kan bare inneholde tall, *, -, / og komma.'],
            memberShare: ['Medlemsandelen må være mellom 0 og 100'],
        })
    }
})

function messagesOf(schema: z.ZodTypeAny, values: unknown): Record<string, string[] | undefined> {
    return parseData(schema, values).error?.flatten().fieldErrors ?? {}
}
