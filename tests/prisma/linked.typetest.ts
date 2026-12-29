import { linked } from '@/prisma/linked'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Row = { id: number }

export function requiredRelations(
    dot: { user: Row | null, accuser: Row | null },
    trial: { registeredBy: Row | null },
    revue: { article: { coverImage: Row | null, articleSections: { cmsImage: Row | null }[] } | null },
): Row[] {
    const { user, accuser } = linked('Dot', dot)
    const { article } = linked('Revue', revue)
    // @ts-expect-error The one who registered a trial may have been deleted.
    const registeredBy: Row = linked('AdmissionTrial', trial).registeredBy
    // @ts-expect-error A section need not have an image, here two levels down.
    const sectionImage: Row = article.articleSections[0].cmsImage
    // @ts-expect-error There is no such model.
    linked('Prikk', dot)
    return [user, accuser, article.coverImage, registeredBy, sectionImage]
}
