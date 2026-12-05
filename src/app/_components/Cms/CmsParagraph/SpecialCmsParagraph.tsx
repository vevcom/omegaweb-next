import CmsParagraph from './CmsParagraph'
import { readSpecialCmsPart } from '@/cms/readSpecialCmsPart'
import type { PropTypes as PropTypesCmsParapraph } from './CmsParagraph'
import type { SpecialCmsParagraph as SpecialCmsParagraphT } from '@/prisma-generated-pn-types'
import type { ReadSpecialCmsParagraph } from '@/cms/paragraphs/types'
import type { Rule } from '@/services/serviceContract'

type PropTypes<EntryRule extends Rule, ImplementationParams> =
    & Pick<PropTypesCmsParapraph<EntryRule, ImplementationParams>, 'submitter' | 'className'>
    & {
        special: SpecialCmsParagraphT,
        readSpecialCmsParagraph: ReadSpecialCmsParagraph
    }

/**
 * Reads a special paragraph and renders it with the standard CmsParagraph, given the owner's submitter of it.
 * @param special - the special paragraph to read
 * @param readSpecialCmsParagraph - the read operation of the service that owns the paragraph
 */
export default async function SpecialCmsParagraph<EntryRule extends Rule, ImplementationParams>({
    special,
    readSpecialCmsParagraph,
    ...props
}: PropTypes<EntryRule, ImplementationParams>) {
    const res = await readSpecialCmsPart(() => readSpecialCmsParagraph({ params: { special } }))
    if (!res.success) return <i>Feil: {res.message}</i>

    return (
        <CmsParagraph cmsParagraph={res.part} {...props} />
    )
}
