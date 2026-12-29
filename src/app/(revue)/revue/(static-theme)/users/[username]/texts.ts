import type { Texts } from '@/lib/languages'

export const texts = {
    settingsOnOmegaveven: {
        nb: 'Innstillinger på Omegaveven',
        nn: 'Innstillingar på Omegaveven',
        en: 'Settings on Omegaveven',
    },
    revueGroups: { nb: 'Revygrupper', nn: 'Revygrupper', en: 'Revue groups' },
    noRevueGroups: { nb: 'Ingen revygrupper.', nn: 'Ingen revygrupper.', en: 'No revue groups.' },
    titleInRevue: ({ title, revue, order }: { title: string, revue: string, order: number }) => ({
        nb: `${title} i ${revue} · ${order}. orden`,
        nn: `${title} i ${revue} · ${order}. orden`,
        en: `${title} in ${revue} · order ${order}`,
    }),
} satisfies Texts
