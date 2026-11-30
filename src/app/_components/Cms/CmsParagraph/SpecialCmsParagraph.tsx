import CmsParagraph from './CmsParagraph'
import { ParagraphEditor } from './DeclaredParagraphEditor'
import { readSpecialCmsPart } from '@/cms/readSpecialCmsPart'
import type { PropTypes as PropTypesCmsParapraph } from './CmsParagraph'
import type { SpecialCmsParagraph as SpecialCmsParagraphT } from '@/prisma-generated-pn-types'
import type { ReadSpecialCmsParagraph, UpdateCmsParagraphAction } from '@/cms/paragraphs/types'

type PropTypes = Pick<PropTypesCmsParapraph, 'className' | 'capabilities'> & {
    /** The owner's action, for an owner not in the contract form. Left out, the owner's submitter around it saves. */
    updateCmsParagraphAction?: UpdateCmsParagraphAction,
    special: SpecialCmsParagraphT,
    readSpecialCmsParagraph: ReadSpecialCmsParagraph
}

/**
 * Reads a special paragraph and renders it with the standard CmsParagraph. A server component,
 * placed inside the owner's submitter, which saves its editor.
 * @param special - the special paragraph to read
 * @param readSpecialCmsParagraph - the read operation of the service that owns the paragraph
 */
export default async function SpecialCmsParagraph({
    special,
    readSpecialCmsParagraph,
    updateCmsParagraphAction,
    ...props
}: PropTypes) {
    const res = await readSpecialCmsPart(() => readSpecialCmsParagraph({ params: { special } }))
    if (!res.success) return <i>Feil: {res.message}</i>

    return updateCmsParagraphAction ? (
        <CmsParagraph cmsParagraph={res.part} updateCmsParagraphAction={updateCmsParagraphAction} {...props} />
    ) : (
        <CmsParagraph cmsParagraph={res.part} editor={<ParagraphEditor cmsParagraph={res.part} />} {...props} />
    )
}
