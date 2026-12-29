import { usePickText } from '#pickText'
import { errorRoomClassName } from '@/components/Form/constants'
import type { LanguageNode } from '@/lib/languages'

/**
 * Words, or anything else that is not a field, among the fields of a form, with the room below it
 * that a field keeps for its error, so it stands as far from the field after it as fields do.
 */
export default function Text({ className, children }: { className?: string, children: LanguageNode }) {
    const pickText = usePickText()
    return <div>
        <div className={className}>{pickText(children)}</div>
        {/* A paragraph, as a field's room is, so its em is the same. */}
        <p aria-hidden className={errorRoomClassName} />
    </div>
}
