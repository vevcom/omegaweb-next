import type { Texts } from '@/lib/languages'

export const texts = {
    orderDoesNotExist: (order: number) => ({
        nb: `Den ${order}'dis orden finnes ikke.`,
        nn: `Den ${order}'dis orden finst ikkje.`,
        en: `Order ${order} does not exist.`,
    }),
} satisfies Texts
