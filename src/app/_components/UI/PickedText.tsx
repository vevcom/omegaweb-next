import { usePickText } from '#pickText'
import type { LanguageText } from '@/lib/languages'

/**
 * A text in the reader's language, for markup where no hook can be called: an async component, the body of
 * a submitter and that of `componentWithSkeleton`.
 */
export default function PickedText({ children }: { children: LanguageText }) {
    return usePickText()(children)
}
