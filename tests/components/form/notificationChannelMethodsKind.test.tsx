import {
    allowedMethods,
    writeOffWhatIsNotEditable,
} from '@/app/(omegaweb)/admin/notification-channels/NotificationChannelKinds'
import { createFormStore } from '@/components/Form/formStore'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { notificationMethodSchema } from '@/services/notifications/channels/subservice/schemas'
import { allNotificationMethodsOn } from '@/services/notifications/constants'
import { describe, expect, test } from '@jest/globals'
import type { FormStore } from '@/components/Form/formStore'
import type { NotificationMethodGeneral } from '@/services/notifications/types'

const noWeekly = { email: true, emailWeekly: false, push: true, feed: false }
const emailOnly = { email: true, emailWeekly: false, push: false, feed: false }
const emailPush = { email: true, emailWeekly: false, push: true, feed: false }

describe('the methods kind of the channel forms', () => {
    test('started under a parent that offers less, starts from what the parent offers, with nothing unsaved', () => {
        const store = storeHolding(allNotificationMethodsOn)
        const start = { held: allNotificationMethodsOn, editable: noWeekly }

        renderedWith(store, { editable: noWeekly }, start)

        expect(store.unsaved()).toBe(false)
        expect(store.startSubmit()).toEqual({ availableMethods: noWeekly })
    })

    test('after a change of parent, cuts as a change, and ticks nothing again when the parent is changed back', () => {
        const store = storeHolding(allNotificationMethodsOn)
        const start = { held: allNotificationMethodsOn, editable: allNotificationMethodsOn }
        renderedWith(store, { editable: allNotificationMethodsOn }, start)
        expect(store.unsaved()).toBe(false)

        renderedWith(store, { editable: emailOnly }, start)
        expect(store.unsaved()).toBe(true)
        renderedWith(store, { editable: allNotificationMethodsOn }, start)

        expect(store.startSubmit()).toEqual({ availableMethods: emailOnly })
    })

    test('changed back to the parent it started under after a tick, cuts the tick as a change', () => {
        const store = storeHolding(emailOnly)
        const start = { held: emailOnly, editable: emailOnly }
        renderedWith(store, { editable: allNotificationMethodsOn }, start)
        store.setValue('availableMethods', allNotificationMethodsOn)

        renderedWith(store, { editable: emailOnly }, start)

        expect(store.value('availableMethods')).toEqual(emailOnly)
        expect(store.unsaved()).toBe(false)
        expect(store.startSubmit()).toEqual({ availableMethods: emailOnly })
    })

    test('put back by discard, starts from what the parent offers again', () => {
        const store = storeHolding(allNotificationMethodsOn)
        const start = { held: allNotificationMethodsOn, editable: noWeekly }
        renderedWith(store, { editable: noWeekly }, start)
        store.setValue('availableMethods', emailOnly)

        store.discard()
        renderedWith(store, { editable: noWeekly }, start)

        expect(store.unsaved()).toBe(false)
        expect(store.startSubmit()).toEqual({ availableMethods: noWeekly })
    })

    test('under the parent it was saved under, keeps a saved method the parent does not offer, with nothing unsaved', () => {
        const store = storeHolding(emailPush)
        const start = { held: emailPush, editable: emailPush }

        renderedWith(store, { editable: emailOnly, kept: emailPush }, start)

        expect(store.unsaved()).toBe(false)
        expect(store.startSubmit()).toEqual({ availableMethods: emailPush })
    })

    test('a kept method unticked is a change, and cannot be ticked again', () => {
        const store = storeHolding(emailPush)
        const start = { held: emailPush, editable: emailPush }
        const allowedBy = { editable: emailOnly, kept: emailPush }
        renderedWith(store, allowedBy, start)
        expect(allowedMethods(emailPush, allowedBy)).toEqual(emailPush)

        store.setValue('availableMethods', emailOnly)
        renderedWith(store, allowedBy, start)

        expect(allowedMethods(emailOnly, allowedBy)).toEqual(emailOnly)
        expect(store.unsaved()).toBe(true)
        expect(store.startSubmit()).toEqual({ availableMethods: emailOnly })
    })

    test('cut by another parent that offers the same, keeps nothing when the saved parent is chosen again', () => {
        const store = storeHolding(emailPush)
        const start = { held: emailPush, editable: emailPush }
        renderedWith(store, { editable: emailOnly, kept: emailPush }, start)

        renderedWith(store, { editable: emailOnly }, start)
        expect(store.unsaved()).toBe(true)
        const savedParentAgain = { editable: emailOnly, kept: emailPush }
        renderedWith(store, savedParentAgain, start)

        expect(allowedMethods(emailOnly, savedParentAgain)).toEqual(emailOnly)
        expect(store.startSubmit()).toEqual({ availableMethods: emailOnly })
    })
})

function storeHolding(availableMethods: NotificationMethodGeneral) {
    const store = createFormStore(() => [], { availableMethods })
    store.mount('availableMethods', undefined)
    return store
}

/** What the kind's effect does after a render with `editable` and `kept`, holding what the form holds. */
function renderedWith(
    store: FormStore,
    allowedBy: { editable: NotificationMethodGeneral, kept?: NotificationMethodGeneral },
    start: { held: NotificationMethodGeneral, editable: NotificationMethodGeneral },
) {
    const path = 'availableMethods'
    const held = store.value(path)
    if (!hasShapeOf(notificationMethodSchema, held)) throw new Error('The form holds no methods.')
    writeOffWhatIsNotEditable({
        set: value => store.setValue(path, value),
        startFromReader: read => store.startFromReader(path, read),
    }, held, allowedBy, start)
}
