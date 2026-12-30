import {
    heldAtStart, readHeld, reordered, rowKeysAt, settledHolding, settledTaken, startedAnew, takenFrom, valuesRead,
    withRow, withRowKeys, withStartingReader, withUnsavedReader, written,
} from './held'
import { namedByRows, placed, sameIssues, withIssuesAt } from './issues'
import {
    hasParentOf, isAtOrBelow, listAt, pathsOfFiles, readPath, samePathValue, topKeyOf, withEntry, without,
    withoutFileSent, withoutPath, withPath,
} from './paths'
import { afterChange, statusOf } from './selfSaving'
import { isUnsaved, movedTo, startedFrom, startOf, withEmptyValue, withShown } from './start'
import { actionErrorMessages, createActionError } from '@/services/actionError'
import type { Held, Reader, Taken } from './held'
import type { ByPath } from './paths'
import type { SelfSaving, ToSave } from './selfSaving'
import type { Start } from './start'
import type { ErrorMessage } from '@/services/error'
import type { SoftIssue } from '@/services/softCheck'

const NO_ERRORS: ErrorMessage[] = []

const NO_SOFT_ISSUES: PlacedSoftIssue[] = []

/**
 * What one rendered submitter holds, see `Held`, and what that is measured against, see `Start`. Values are read and
 * written by path, as `variants.1.quotas.0.places`. A field subscribes to its own path, and is notified of a write at
 * it, above it or below it, and of nothing else.
 *
 * `check` gives the issues that stand in the way of submitting the values. With `autosave` the form saves itself, see
 * `saveUnsaved`. With `softCheck` the values are checked as they change, and what it finds is shown at the fields and
 * never stands in the way of a submit. With `revertToDefaultsOnError` a refused submit or save, by the check or by the
 * server, puts back what the form started from or last saved, and shows why it was refused. `alwaysSent` are keys sent
 * also with no field at them, as the discriminator of the member of a union the form is of.
 */
export function createFormStore(
    check: (values: FormValues) => ErrorMessage[],
    defaultValues: FormValues = {},
    autosave?: Autosave,
    softCheck?: SoftChecking,
    { revertToDefaultsOnError = false, alwaysSent = [] }: StoreOptions = {},
) {
    let held: Held = heldAtStart(defaultValues)
    let start: Start = startOf(defaultValues)
    let submit: Submit = { state: 'idle', taken: takenFrom(held), typedSince: false }
    let button: PressedButton | undefined
    let saving: SelfSaving = { at: 'REST', status: 'untouched' }
    // Counts the changes, each before anything it does can throw, so no save is taken to hold a newer one.
    let changes = 0
    let saveTimer: ReturnType<typeof setTimeout> | undefined
    const fields = {
        below: new Map<string, number>(),
        own: new Map<string, number>(),
        rowNames: new Map<string, string>(),
    }
    const listeners = new Map<string, Set<Listener>>()
    const formListeners = new Set<Listener>()
    const changeListeners = new Set<Listener>()
    let generalErrors = NO_ERRORS
    // Counts the times the form started over, which makes anew the input of each uncontrolled kind.
    let generation = 0
    // After a refused submit the form is checked as its values change, so an error goes when it is put right.
    let refused = false
    let submitPressed = false
    // The changed fields left while a button that submits was held down, which its release checks.
    const leftWhilePressed = new Set<string>()
    // Counts the refused submits, so a tab holding a refused field is brought forward by each.
    let refusals = 0
    // The last run of the soft check, dropped as a reader it reads is set, which changes no value it can compare.
    let softRun: { values: FormValues, from: FormValues } | undefined
    let softFound: PlacedSoftIssue[] = []
    const softReads = new WeakMap<Reader, unknown>()
    let softIssues: ByPath<PlacedSoftIssue[]> = new Map()

    return {
        /**
         * Returns what unmounts the field. A field with no value yet starts as `emptyValue`, and so does what it started
         * from. A list takes only the issues at its own path, a field also those below it.
         */
        mount: (path: string, emptyValue: unknown, takes: 'below' | 'own' = 'below') => {
            const counts = fields[takes]
            counts.set(path, (counts.get(path) ?? 0) + 1)
            if (emptyValue !== undefined && readValue(path) === undefined && hasParentOf(held.values, path)) {
                held = { ...held, values: withPath(held.values, path, emptyValue) }
                start = withEmptyValue(start, path, emptyValue)
                notify(path)
            }
            checkSoftly()
            return () => {
                const count = counts.get(path) ?? 0
                if (count > 1) counts.set(path, count - 1)
                else counts.delete(path)
                checkSoftly()
            }
        },

        value: readValue,

        /** A value as the form last saved it, or started from before a save, which a submit's own typing does not touch. */
        savedValue: (path: string) => readPath(start.from, path),

        setValue: (path: string, value: unknown) => {
            write(path, value)
            change(path)
        },

        /** Sets a value that is made only when the form reads it, such as the markdown of an editor. */
        setReader: (path: string, read: () => unknown) => {
            held = withUnsavedReader(held, path, read)
            forgetSoftRead(path, read)
            change(path)
        },

        /** Sets what a field starts from as a reader, which is no change, such as the markdown of an editor's html. */
        startFromReader: (path: string, read: () => unknown) => {
            held = withStartingReader(held, path, read)
            forgetSoftRead(path, read)
            if (softChecks(path)) checkSoftly()
        },

        /**
         * Sets the value a field shows without having been given it, such as the first option of a select. It is no change,
         * unless it follows one the form has not saved, such as of the value the options are made from.
         */
        setShown: (path: string, value: unknown) => {
            if (!hasParentOf(held.values, path)) return
            const nothingYet = readValue(path) === undefined && readPath(start.from, path) === undefined
            // A form that saves itself never moves what it started from, so what is unsaved is what it has not yet saved.
            const followsChange = autosave ? ['unsaved', 'saving'].includes(statusOf(saving)) : unsaved()
            if (!nothingYet && followsChange) {
                write(path, value)
                change(path, { typed: false })
                return
            }
            write(path, value)
            start = withShown(start, path, value)
            checkSoftly()
        },

        /** The keys of the rows of a list, in their order, made when first asked for. */
        keys: (path: string) => {
            held = withRowKeys(held, path)
            return rowKeysAt(held, path)
        },

        addRow: (path: string, row: unknown) => {
            held = withRow(held, path, row)
            notify(path)
            change(path)
        },

        removeRow: (path: string, index: number) => {
            const places = listAt(held.values, path).map((_, position) => position)
            reorder(path, places.filter(position => position !== index))
        },

        /** Puts the rows of a list in the order of `keys`, which holds the key of each row once. */
        moveRows: (path: string, keys: number[]) => {
            const kept = rowKeysAt(held, path)
            reorder(path, keys.map(key => kept.indexOf(key)))
        },

        /** Names the rows of a list by a key of theirs in an issue of a row that is shown above the list. */
        nameRows: (path: string, key: string) => {
            fields.rowNames.set(path, key)
            return () => {
                fields.rowNames.delete(path)
            }
        },

        /** Checks a field that is left, once it has been changed. After a refused submit each change has checked it. */
        leave: (path: string) => {
            if (autosave) void saveUnsaved()
            if (refused || !held.changed.has(path)) return
            if (submitPressed) leftWhilePressed.add(path)
            else checkLeft([path])
        },

        /**
         * A button that submits the form, or opens the confirmation that does, is held down until `releaseSubmit`. A
         * field left meanwhile is checked then, so its error does not move the button from under the pointer before the
         * click lands.
         */
        pressSubmit: () => {
            submitPressed = true
        },

        releaseSubmit: () => {
            submitPressed = false
            const left = Array.from(leftWhilePressed)
            leftWhilePressed.clear()
            if (!refused) checkLeft(left)
        },

        errors: (path: string) => held.errors.get(path) ?? NO_ERRORS,

        /** What the soft check found that is shown at the field of this path. */
        softIssues: (path: string) => softIssues.get(path) ?? NO_SOFT_ISSUES,

        softChecks,

        subscribeToField: (path: string, listener: Listener) => {
            const pathListeners = listeners.get(path) ?? new Set<Listener>()
            listeners.set(path, pathListeners)
            pathListeners.add(listener)
            return () => {
                pathListeners.delete(listener)
            }
        },

        generalErrors: () => generalErrors,

        submitState: () => submit.state,

        saveStatus: () => statusOf(saving),

        unsaved,

        takesSubmit,

        generation: () => generation,

        refusals: () => refusals,

        saveUnsaved,

        /** Notified when the state of the submit or the save changes, or the errors that belong to no field. */
        subscribeToForm: (listener: Listener) => {
            formListeners.add(listener)
            return () => {
                formListeners.delete(listener)
            }
        },

        /** Notified when any value changes, or the form starts over, for what says whether anything is unsaved. */
        subscribeToChanges: (listener: Listener) => {
            changeListeners.add(listener)
            return () => {
                changeListeners.delete(listener)
            }
        },

        /**
         * The submit to come is from this button, which sends `sends` beside the fields. The form holds them as values
         * too, so defaults given before they are saved do not start it over.
         */
        submitFrom: (id: string, sends: object) => {
            if (!takesSubmit()) return
            button = { id, sends: { ...sends }, isSubmitted: false }
            Object.entries(sends).forEach(([name, value]) => {
                write(name, value)
                change(name)
            })
            notifyForm()
        },

        submittedFrom: () => button?.id,

        /**
         * Gives the values to submit and marks the submit as under way. Gives nothing when no submit is taken, or when the
         * values are refused, whose issues are then shown.
         */
        startSubmit: (): FormValues | undefined => {
            if (!takesSubmit()) return undefined
            button = button?.isSubmitted === false ? { ...button, isSubmitted: true } : undefined
            const submitted = submittedValues()
            const issues = check(submitted)
            if (issues.length > 0) {
                refuse(issues)
                return undefined
            }
            showIssues([])
            setSubmit({ ...submit, state: 'pending', taken: takenFrom(held), typedSince: false })
            return submitted
        },

        refuse,

        /** Refuses a submit the server has saved, so the values are what is saved and nothing is put back. */
        refuseSaved: (issues: ErrorMessage[]) => refuse(issues, { revert: false }),

        /** What was submitted is what the form now starts from, but for the files sent. */
        succeed: () => {
            refused = false
            start = { ...start, from: withoutFiles(submit.taken.values) }
            start = {
                ...start,
                softFrom: softCheck ? softCheck.settle(start.from, start.softFrom) : start.softFrom,
                shown: new Map(),
            }
            dropFilesSent(submit.taken.values)
            held = settledTaken(held, submit.taken)
            checkSoftly()
            notifyChange()
            setSubmit({ ...submit, state: 'succeeded' })
        },

        /** Nothing while no list is being sent in parts. */
        partsSent: () => submit.parts,

        setPartsSent: (parts: PartsSent | undefined) => {
            submit = { ...submit, parts }
            notifyForm()
        },

        /** Takes a part the server has saved out of the list at `path`, so a refusal of a later part leaves the rest. */
        takeSent: (path: string, part: unknown[]) => {
            const left = (values: FormValues) => withoutItems(listAt(values, path), part)
            const { taken } = submit
            submit = { ...submit, taken: { ...taken, values: withPath(taken.values, path, left(taken.values)) } }
            write(path, left(held.values))
            notifyChange()
        },

        clearSuccess: () => {
            if (submit.state === 'succeeded') setSubmit({ ...submit, state: 'idle' })
        },

        /** Puts back what the form started from or last saved. */
        discard: () => startOver(start.from, start.softFrom),

        /**
         * Takes default values given again, such as those of a page refreshed after a save. With nothing unsaved the form
         * starts over from them, and otherwise they are what discard puts back.
         */
        takeDefaults: (defaults: FormValues) => {
            if (samePathValue(defaults, start.lastGiven)) {
                const settled = settledHolding(held, defaults)
                if (settled === held) return
                held = settled
                checkSoftly()
                notifyChange()
                return
            }
            if (!unsaved()) {
                start = { ...start, lastGiven: defaults }
                startOver(defaults)
                return
            }
            start = movedTo(start, defaults)
            held = settledHolding(held, defaults)
            // What a form that saves itself has saved, and not changed since, is older than defaults given after it.
            if (statusOf(saving) === 'saved' && unsaved()) {
                startOver(defaults)
                return
            }
            checkSoftly()
            notifyChange()
        },
    }

    function checkLeft(paths: string[]) {
        if (paths.length === 0) return
        const { byField } = placedErrors(check(submittedValues()))
        paths.forEach(path => setFieldErrors(path, byField.get(path) ?? NO_ERRORS))
    }

    function unsaved() {
        return isUnsaved(held, start)
    }

    /** What was typed while a submit was under way is not in it, so it may be submitted while the success still shows. */
    function takesSubmit() {
        return submit.state === 'idle' || (submit.state === 'succeeded' && submit.typedSince && unsaved())
    }

    /** Whether the soft check reads the value at this path, and so speaks for the field there. */
    function softChecks(path: string) {
        return softCheck?.keys.includes(topKeyOf(path)) ?? false
    }

    function change(path: string, { typed } = { typed: true }) {
        held = { ...held, changed: withEntry(held.changed, path, true) }
        changes += 1
        if (typed) setSubmit(afterTyping(submit))
        notifyChange()
        checkSoftly()
        if (refused) showIssues(check(submittedValues()))
        if (!autosave) return
        setSaving(afterChange(saving))
        clearTimeout(saveTimer)
        saveTimer = setTimeout(() => void saveUnsaved(), autosave.delayMs)
    }

    /** A failed save is tried again by the next change or leave, unless the form reverted, which left nothing to try. */
    async function saveUnsaved() {
        clearTimeout(saveTimer)
        if (!autosave) return
        if (saving.at === 'SENDING_OLDER') saving = { ...saving, next: valuesToSave() }
        if (saving.at !== 'REST') return
        if (saving.status === 'unsaved' || (saving.status === 'failed' && !revertToDefaultsOnError)) {
            await save(autosave.save, valuesToSave())
        }
    }

    /** Saves the values, and then those that waited for the answer. */
    async function save(send: Autosave['save'], sent: ToSave) {
        const { values } = sent
        const issues = check(values)
        if (issues.length > 0) {
            failSave(issues)
            return
        }

        showIssues([])
        setSaving({ at: 'SENDING' })
        let refusal: ErrorMessage[]
        try {
            refusal = await send(values)
        } catch {
            refusal = actionErrorMessages(createActionError('UNKNOWN ERROR'))
        }
        if (refusal.length === 0) {
            start = { ...start, savedItself: withoutFiles({ ...start.savedItself ?? start.from, ...values }) }
            dropFilesSent(values)
        }

        const next = saving.at === 'SENDING_OLDER' ? saving.next : undefined
        saving = { at: 'REST', status: statusOf(saving) }
        if (changes !== sent.changes) {
            setSaving({ at: 'REST', status: 'unsaved' })
            if (next) await save(send, next)
            return
        }
        if (refusal.length > 0) {
            failSave(refusal)
            return
        }
        refused = false
        showIssues([])
        setSaving({ at: 'REST', status: 'saved' })
    }

    function valuesToSave(): ToSave {
        return { values: submittedValues(), changes }
    }

    function failSave(issues: ErrorMessage[]) {
        revertIfAsked()
        refused = true
        showIssues(issues)
        setSaving({ at: 'REST', status: 'failed' })
    }

    function revertIfAsked() {
        const { savedItself, from, softFrom } = start
        if (revertToDefaultsOnError) startOver(savedItself ?? from, savedItself ?? softFrom)
    }

    /** An input cannot be given again a file that was sent, so it is held no more, unless another has been picked since. */
    function dropFilesSent(sent: FormValues) {
        if (saving.at === 'SENDING_OLDER' && saving.next) {
            const { next } = saving
            saving = { ...saving, next: { ...next, values: withoutFilesSent(next.values, sent) } }
        }
        pathsOfFiles(sent).forEach(path => {
            const left = withoutFileSent(held.values, path, readPath(sent, path))
            if (left === held.values) return
            held = { ...held, values: left }
            notify(path)
        })
    }

    function readValue(path: string) {
        return readHeld(held, path)
    }

    function write(path: string, value: unknown) {
        held = written(held, path, value)
        notify(path)
    }

    function reorder(path: string, order: number[]) {
        held = reordered(held, path, order)
        notify(path)
        change(path)
    }

    function startOver(from: FormValues, softFrom = from) {
        held = startedAnew(held, from)
        start = startedFrom(start, from, softFrom)
        refused = false
        generalErrors = NO_ERRORS
        generation += 1
        checkSoftly()
        listeners.forEach(pathListeners => pathListeners.forEach(listener => listener()))
        notifyChange()
        notifyForm()
    }

    /** The values of every top-level key with a field or a list at it or below it, whole, and what the button sends. */
    function submittedValues(): FormValues {
        const mountedPaths = [...Array.from(fields.below.keys()), ...Array.from(fields.own.keys())]
        const sent = Array.from(new Set([...mountedPaths.map(topKeyOf), ...alwaysSent]))
        const read = valuesRead(held.values, held.readers)
        return { ...Object.fromEntries(sent.map(key => [key, read[key]])), ...button?.sends }
    }

    function refuse(issues: ErrorMessage[], { revert } = { revert: true }) {
        if (revert) revertIfAsked()
        refused = true
        refusals += 1
        showIssues(issues)
        notifyForm()
        setSubmit({ ...submit, state: 'idle' })
    }

    function showIssues(issues: ErrorMessage[]) {
        const { byField, general } = placedErrors(issues)
        pathsOfEither(held.errors, byField).forEach(path => setFieldErrors(path, byField.get(path) ?? NO_ERRORS))
        if (sameIssues(generalErrors, general)) return
        generalErrors = general
        notifyForm()
    }

    function placedErrors(issues: ErrorMessage[]) {
        const { byField, general } = placed(issues, fields)
        const named = Array.from(byField).map(([path, atField]): [string, ErrorMessage[]] => (
            [path, atField.map(issue => namedByRows(issue, path, fields, held.values))]
        ))
        return { byField: new Map(named), general }
    }

    /**
     * Runs the soft check when something it reads has changed since it last ran, on every value held and not only those
     * of a mounted field, and places what it found at the fields mounted now.
     */
    function checkSoftly() {
        if (!softCheck) return
        const { values } = held
        const from = start.softFrom
        if (softRun?.values !== values || softRun.from !== from) {
            // Set before the check, so one that throws does not run again until something it reads has changed.
            softRun = { values, from }
            const read = valuesRead(values, without(held.readers, path => !softChecks(path)), softRead)
            softFound = softCheck.issues(read, from).map((issue, order) => ({ ...issue, order }))
        }
        const { byField } = placed(softFound, fields)
        pathsOfEither(softIssues, byField).forEach(path => setSoftIssues(path, byField.get(path) ?? NO_SOFT_ISSUES))
    }

    function softRead(reader: Reader) {
        if (!softReads.has(reader)) softReads.set(reader, reader())
        return softReads.get(reader)
    }

    /** A reader set again may make something else, also when it is the same function. */
    function forgetSoftRead(path: string, reader: Reader) {
        softReads.delete(reader)
        if (softChecks(path)) softRun = undefined
    }

    // Issues that say the same keep their array, so what shows them is not rendered again.
    function setFieldErrors(path: string, errors: ErrorMessage[]) {
        if (sameIssues(held.errors.get(path) ?? NO_ERRORS, errors)) return
        held = { ...held, errors: withIssuesAt(held.errors, path, errors) }
        notifyPath(path)
    }

    function setSoftIssues(path: string, issues: PlacedSoftIssue[]) {
        if (sameIssues(softIssues.get(path) ?? NO_SOFT_ISSUES, issues, sameFinding)) return
        softIssues = withIssuesAt(softIssues, path, issues)
        notifyPath(path)
    }

    function setSubmit(next: Submit) {
        const isSameState = next.state === submit.state
        submit = next
        if (!isSameState) notifyForm()
    }

    function setSaving(next: SelfSaving) {
        const isSameStatus = statusOf(next) === statusOf(saving)
        saving = next
        if (!isSameStatus) notifyForm()
    }

    function notify(path: string) {
        listeners.forEach((pathListeners, listened) => {
            if (isAtOrBelow(listened, path) || isAtOrBelow(path, listened)) pathListeners.forEach(listener => listener())
        })
    }

    function notifyPath(path: string) {
        listeners.get(path)?.forEach(listener => listener())
    }

    function notifyChange() {
        changeListeners.forEach(listener => listener())
        // Whether a submit is taken as the success shows follows what is unsaved, and the buttons listen to the form.
        if (submit.state === 'succeeded') notifyForm()
    }

    function notifyForm() {
        formListeners.forEach(listener => listener())
    }
}

export type FormValues = Record<string, unknown>

export type FormStore = ReturnType<typeof createFormStore>

type StoreOptions = { revertToDefaultsOnError?: boolean, alwaysSent?: readonly string[] }

/** How a form saves itself: a moment after the last change, by sending its values to `save`. */
export type Autosave = {
    delayMs: number,
    /** Gives the issues that refused the values, and none when they were saved. */
    save: (values: FormValues) => Promise<ErrorMessage[]>,
}

/**
 * A check of the values, with what the form started from, whose findings never refuse them: `keys`
 * are the names it reads. `settle` gives what a save of `sent` left saved, from what was saved before it.
 */
export type SoftChecking = {
    keys: readonly string[],
    issues: (values: FormValues, startedFrom: FormValues) => SoftIssue[],
    settle: (sent: FormValues, before: FormValues) => FormValues,
}

/** What a soft check found, with its place among the findings, so that they are listed in the check's order. */
export type PlacedSoftIssue = SoftIssue & { order: number }

export type SubmitState = 'idle' | 'pending' | 'succeeded'

/** Of a list sent in parts, the parts saved and the parts in all. */
export type PartsSent = { sent: number, of: number }

/**
 * The submit under way, or else the last one. `taken` is what it took, and before the first what the form was made
 * with. `typedSince` says whether something has been typed since, which is then not in it.
 */
type Submit = { state: SubmitState, taken: Taken, typedSince: boolean, parts?: PartsSent }

/**
 * The button the submit to come is from, or the last one was, with what it sends. It outlasts the form starting over, as
 * its check mark does.
 */
type PressedButton = { id: string, sends: FormValues, isSubmitted: boolean }

type Listener = () => void

/** The success is of the values before what is typed, which may be submitted at once. */
function afterTyping(submit: Submit): Submit {
    return { ...submit, state: submit.state === 'succeeded' ? 'idle' : submit.state, typedSince: true }
}

/** The values with no file, a file in a list taken out of it, since an input cannot be given one again. */
function withoutFiles(values: FormValues) {
    return pathsOfFiles(values).reverse().reduce((made, path) => withoutPath(made, path), values)
}

/** The list without the items sent, each once, so an item held twice and sent once is held once after. */
function withoutItems(list: unknown[], sent: unknown[]) {
    const left = [...sent]
    return list.filter(item => {
        const at = left.indexOf(item)
        if (at < 0) return true
        left.splice(at, 1)
        return false
    })
}

function sameFinding(one: PlacedSoftIssue, other: PlacedSoftIssue) {
    return one.level === other.level && one.order === other.order
}

function pathsOfEither(one: ByPath<unknown>, other: ByPath<unknown>) {
    return Array.from(one.keys()).concat(Array.from(other.keys()))
}

function withoutFilesSent(values: FormValues, sent: FormValues) {
    return pathsOfFiles(sent).reduce((left, path) => withoutFileSent(left, path, readPath(sent, path)), values)
}
