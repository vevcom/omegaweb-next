import { texts } from './texts'
import { usePickText } from '#pickText'

function fillClassName(taken: number, places: number) {
    if (taken > places) return 'bg-error'
    return taken === places && places > 0 ? 'bg-success' : 'bg-primary'
}

function fillPercent(taken: number, places: number) {
    if (places === 0) return taken > 0 ? 100 : 0
    return Math.min(100, taken / places * 100)
}

/** How full a quota is. Over its places, as after a cut in them, it shows red. */
export default function EventQuotaBar({ taken, places }: { taken: number, places: number }) {
    const pickText = usePickText()

    return <div
        role="img"
        aria-label={pickText(texts.placesTaken({ taken, places }))}
        className="h-2 rounded-full bg-base-300 overflow-hidden"
    >
        <div className={`
            h-full transition-[width] duration-300
            ${fillClassName(taken, places)}
        `} style={{ width: `${fillPercent(taken, places)}%` }} />
    </div>
}
