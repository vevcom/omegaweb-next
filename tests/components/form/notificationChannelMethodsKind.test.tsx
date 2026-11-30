import { writeOffWhatIsNotEditable } from '@/app/(omegaweb)/admin/notification-channels/NotificationChannelKinds'
import { createFormStore } from '@/components/Form/Declared/formStore'
import { allNotificationMethodsOn } from '@/services/notifications/constants'
import { describe, expect, test } from '@jest/globals'
import type { FormStore } from '@/components/Form/Declared/formStore'
import type { NotificationMethodGeneral } from '@/services/notifications/types'

const noWeekly = { email: true, emailWeekly: false, push: true }
const emailOnly = { email: true, emailWeekly: false, push: false }

describe('the methods kind of the channel forms', () => {
    test('started under a parent that offers less, starts from what the parent offers, with nothing unsaved', () => {
        const store = storeHolding(allNotificationMethodsOn)
        const start = { held: allNotificationMethodsOn, editable: noWeekly }

        renderedWith(store, noWeekly, start)

        expect(store.unsaved()).toBe(false)
        expect(store.startSubmit()).toEqual({ availableMethods: noWeekly })
    })

    test('after a change of parent, cuts as a change, and ticks nothing again when the parent is changed back', () => {
        const store = storeHolding(allNotificationMethodsOn)
        const start = { held: allNotificationMethodsOn, editable: allNotificationMethodsOn }
        renderedWith(store, allNotificationMethodsOn, start)
        expect(store.unsaved()).toBe(false)

        renderedWith(store, emailOnly, start)
        expect(store.unsaved()).toBe(true)
        renderedWith(store, allNotificationMethodsOn, start)

        expect(store.startSubmit()).toEqual({ availableMethods: emailOnly })
    })

    test('changed back to the parent it started under after a tick, cuts the tick as a change', () => {
        const store = storeHolding(emailOnly)
        const start = { held: emailOnly, editable: emailOnly }
        renderedWith(store, allNotificationMethodsOn, start)
        store.setValue('availableMethods', allNotificationMethodsOn)

        renderedWith(store, emailOnly, start)

        expect(store.value('availableMethods')).toEqual(emailOnly)
        expect(store.unsaved()).toBe(false)
        expect(store.startSubmit()).toEqual({ availableMethods: emailOnly })
    })

    test('put back by discard, starts from what the parent offers again', () => {
        const store = storeHolding(allNotificationMethodsOn)
        const start = { held: allNotificationMethodsOn, editable: noWeekly }
        renderedWith(store, noWeekly, start)
        store.setValue('availableMethods', emailOnly)

        store.discard()
        renderedWith(store, noWeekly, start)

        expect(store.unsaved()).toBe(false)
        expect(store.startSubmit()).toEqual({ availableMethods: noWeekly })
    })
})

function storeHolding(availableMethods: NotificationMethodGeneral) {
    const store = createFormStore(() => [], { availableMethods })
    store.mount('availableMethods', undefined)
    return store
}

/** What the kind's effect does after a render with `editable`, given the field as the form binds it then. */
function renderedWith(
    store: FormStore,
    editable: NotificationMethodGeneral,
    start: { held: NotificationMethodGeneral, editable: NotificationMethodGeneral },
) {
    const path = 'availableMethods'
    writeOffWhatIsNotEditable({
        name: path,
        value: store.value(path),
        set: value => store.setValue(path, value),
        setReader: read => store.setReader(path, read),
        startFromReader: read => store.startFromReader(path, read),
        setShown: shown => store.setShown(path, shown),
        leave: () => store.leave(path),
    }, editable, start)
}
