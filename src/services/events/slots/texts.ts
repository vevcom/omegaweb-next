import { placesInWords, slotsInWords } from './display'
import type { Texts } from '@/lib/languages'

export const texts = {
    noCompanySchedule: {
        nb: 'Bedriften ser ikke timeplanen til et arrangement av denne typen.',
        nn: 'Bedrifta ser ikkje timeplanen til eit arrangement av denne typen.',
        en: 'The company does not see the schedule of an event of this type.',
    },

    withoutSchedule: {
        nb: 'En variant med tidsluker må ha en timeplan.',
        nn: 'Ein variant med tidsluker må ha ein timeplan.',
        en: 'A variant with time slots must have a schedule.',
    },
    listWithSchedule: {
        nb: 'Bare en variant med tidsluker har en timeplan.',
        nn: 'Berre ein variant med tidsluker har ein timeplan.',
        en: 'Only a variant with time slots has a schedule.',
    },
    placesNotSlots: ({ places, slots }: { places: number, slots: number }) => ({
        nb: `Kvotene har ${placesInWords(places).nb} til sammen, men det er ${slotsInWords(slots).nb}.`,
        nn: `Kvotane har ${placesInWords(places).nn} til saman, men det er ${slotsInWords(slots).nn}.`,
        en: `The quotas have ${placesInWords(places).en} in all, but the number of time slots is ${slots}.`,
    }),
    placesMustBeSlots: ({ places, slots }: { places: number, slots: number }) => ({
        nb: `Kvotene har ${placesInWords(places).nb} til sammen, men det er ${slotsInWords(slots).nb}. `
            + 'De må være like mange.',
        nn: `Kvotane har ${placesInWords(places).nn} til saman, men det er ${slotsInWords(slots).nn}. `
            + 'Dei må vere like mange.',
        en: `The quotas have ${placesInWords(places).en} in all, but the number of time slots is ${slots}. `
            + 'They must be the same.',
    }),
    slotsOutsideEvent: {
        nb: 'Tidslukene ligger utenfor tiden arrangementet varer.',
        nn: 'Tidslukene ligg utanfor tida arrangementet varer.',
        en: 'The time slots are outside the time of the event.',
    },

    startMissing: {
        nb: 'Sett når den første tidsluken starter.',
        nn: 'Set når den første tidsluka startar.',
        en: 'Set when the first time slot starts.',
    },
    slotLength: ({ min, max }: { min: number, max: number }) => ({
        nb: `En tidsluke må vare fra ${min} til ${max} minutter.`,
        nn: `Ei tidsluke må vare frå ${min} til ${max} minutt.`,
        en: `A time slot must last from ${min} to ${max} minutes.`,
    }),
    breakLength: ({ min, max }: { min: number, max: number }) => ({
        nb: `Pausen mellom tidslukene må være fra ${min} til ${max} minutter.`,
        nn: `Pausen mellom tidslukene må vere frå ${min} til ${max} minutt.`,
        en: `The break between the time slots must be from ${min} to ${max} minutes.`,
    }),
    scheduleLength: ({ min, max }: { min: number, max: number }) => ({
        nb: `Timeplanen må vare fra ${min} til ${max} minutter.`,
        nn: `Timeplanen må vare frå ${min} til ${max} minutt.`,
        en: `The schedule must last from ${min} to ${max} minutes.`,
    }),
    longBreakInterval: ({ min, max }: { min: number, max: number }) => ({
        nb: `Det må gå fra ${min} til ${max} minutter mellom de lengre pausene.`,
        nn: `Det må gå frå ${min} til ${max} minutt mellom dei lengre pausane.`,
        en: `There must be from ${min} to ${max} minutes between the longer breaks.`,
    }),
    longBreakLength: (max: number) => ({
        nb: `En lengre pause må være lengre enn den vanlige, og maks ${max} minutter.`,
        nn: `Ein lengre pause må vere lengre enn den vanlege, og maks ${max} minutt.`,
        en: `A longer break must be longer than the ordinary one, and at most ${max} minutes.`,
    }),
    noSlotsGiven: {
        nb: 'Timeplanen gir ingen tidsluker. Gjør den lengre, eller tidslukene kortere.',
        nn: 'Timeplanen gir ingen tidsluker. Gjer han lengre, eller tidslukene kortare.',
        en: 'The schedule gives no time slots. Make it longer, or the time slots shorter.',
    },
    tooManySlots: ({ slots, max }: { slots: number, max: number }) => ({
        nb: `Timeplanen gir ${slotsInWords(slots).nb}, men det kan være maks ${max}.`,
        nn: `Timeplanen gir ${slotsInWords(slots).nn}, men det kan vere maks ${max}.`,
        en: `The schedule gives ${slotsInWords(slots).en}, but there can be at most ${max}.`,
    }),

    holdersNotPlaced: {
        nb: 'Noen har tidsluker som ikke finnes i den nye timeplanen. Plasser dem i de nye tidslukene, '
            + 'eller meld av alle.',
        nn: 'Nokre har tidsluker som ikkje finst i den nye timeplanen. Plasser dei i dei nye tidslukene, '
            + 'eller meld av alle.',
        en: 'Some have time slots that are not in the new schedule. Place them in the new time slots, or '
            + 'deregister everyone.',
    },
    paidOnWaitingList: {
        nb: 'Noen som har betalt for plassen sin, er satt på ventelisten. Gi dem en tidsluke, eller meld dem av.',
        nn: 'Nokre som har betalt for plassen sin, er sette på ventelista. Gi dei ei tidsluke, eller meld dei av.',
        en: 'Someone who has paid for their place is put on the waiting list. Give them a time slot, or '
            + 'deregister them.',
    },
    registrationsChangedBeforeRemoval: {
        nb: 'Påmeldingene er endret siden skjemaet ble åpnet. Last inn siden på nytt, endre timeplanen '
            + 'igjen, og se hvem som meldes av.',
        nn: 'Påmeldingane er endra sidan skjemaet vart opna. Last inn sida på nytt, endre timeplanen igjen, '
            + 'og sjå kven som blir melde av.',
        en: 'The registrations have changed since the form was opened. Reload the page, change the schedule '
            + 'again, and see who will be deregistered.',
    },
    registrationsChangedBeforePlacing: {
        nb: 'Påmeldingene er endret siden skjemaet ble åpnet. Last inn siden på nytt, endre timeplanen '
            + 'igjen, og plasser dem.',
        nn: 'Påmeldingane er endra sidan skjemaet vart opna. Last inn sida på nytt, endre timeplanen igjen, '
            + 'og plasser dei.',
        en: 'The registrations have changed since the form was opened. Reload the page, change the schedule '
            + 'again, and place them.',
    },
    placedTwice: {
        nb: 'Noen er plassert to ganger.',
        nn: 'Nokon er plassert to gonger.',
        en: 'Someone is placed twice.',
    },
    placedInUnknownSlot: {
        nb: 'Noen er plassert i en tidsluke som ikke finnes.',
        nn: 'Nokon er plassert i ei tidsluke som ikkje finst.',
        en: 'Someone is placed in a time slot that does not exist.',
    },
    twoInOneSlot: {
        nb: 'To er plassert i samme tidsluke.',
        nn: 'To er plasserte i same tidsluke.',
        en: 'Two are placed in the same time slot.',
    },
} satisfies Texts
