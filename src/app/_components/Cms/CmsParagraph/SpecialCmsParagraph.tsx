import CmsParagraph from './CmsParagraph'
import { readSpecialCmsPart } from '@/cms/readSpecialCmsPart'
import PickedText from '@/components/UI/PickedText'
import type { PropTypes as PropTypesCmsParapraph } from './CmsParagraph'
import type { SpecialCmsParagraph as SpecialCmsParagraphT } from '@/prisma-generated-pn-types'
import type { ReadSpecialCmsParagraph } from '@/cms/paragraphs/types'

type PropTypes =
    & Pick<PropTypesCmsParapraph, 'capability' | 'className'>
    & {
        special: SpecialCmsParagraphT,
        readSpecialCmsParagraph: (args: { params: { special: SpecialCmsParagraphT } }) => ReturnType<ReadSpecialCmsParagraph>
    }

/**
 * Reads a special paragraph and renders it with the standard CmsParagraph, given the owner's capability of it.
 * @param special - the special paragraph to read
 * @param readSpecialCmsParagraph - the server capability that reads it, of the service that owns the paragraph
 */
export default async function SpecialCmsParagraph({
    special,
    readSpecialCmsParagraph,
    ...props
}: PropTypes) {
    const res = await readSpecialCmsPart(() => readSpecialCmsParagraph({ params: { special } }))
    if (!res.success) return <i>Feil: <PickedText>{res.message}</PickedText></i>

    return (
        <CmsParagraph cmsParagraph={res.part} {...props} />
    )
}
