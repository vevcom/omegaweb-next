import { usePickText } from '#pickText'
import type { LanguageText } from '@/lib/languages'

export default function Tag({ children }: { children: LanguageText }) {
    const pickText = usePickText()

    return (
        <span className="px-2 rounded-round border text-s whitespace-nowrap border-base-content/80 text-base-content/80">
            {pickText(children)}
        </span>
    )
}
