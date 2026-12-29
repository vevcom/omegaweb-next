import { texts } from './texts'
import { usePickText } from '#pickText'

export default function LockerNotFound() {
    const pickText = usePickText()
    return (
        <div>
            <h2>{pickText(texts.doesNotExist)}</h2>
            <p>{pickText(texts.contactIfWrong)}</p>
        </div>
    )
}
