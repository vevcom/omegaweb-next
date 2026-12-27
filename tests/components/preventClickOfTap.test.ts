import { preventClickOfTap } from '@/components/PopUp/preventClickOfTap'
import { expect, test } from '@jest/globals'

test('the tap makes no click, and the next one there does', () => {
    const target = pressed()
    expect(endsInClick(target)).toBe(false)
    expect(endsInClick(target)).toBe(true)
})

test('a touch that is cancelled leaves the next tap there to click', () => {
    const target = pressed()
    target.dispatchEvent(new Event('touchcancel'))
    expect(endsInClick(target)).toBe(true)
})

function pressed() {
    const target = new EventTarget()
    target.addEventListener('touchstart', preventClickOfTap, { once: true })
    target.dispatchEvent(new Event('touchstart'))
    return target
}

function endsInClick(target: EventTarget) {
    return target.dispatchEvent(new Event('touchend', { cancelable: true }))
}
