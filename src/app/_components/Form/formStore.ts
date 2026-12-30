import {
    heldAtStart, readHeld, reordered, rowKeysAt, settledHolding, settledTaken, startedAnew, takenFrom, valuesRead,
    withRow, withRowKeys, withStartingReader, withUnsavedReader, written,
} from './held'
import {
    hasParentOf, isAtOrBelow, isBelow, listAt, pathsOfFiles, readPath, samePathValue, topKeyOf, withEntry, without,
    withoutFileSent, withoutPath, withPath,
} from './paths'
import { isUnsaved, movedTo, startedFrom, startOf, withEmptyValue, withShown } from './start'
import { actionErrorMessages, createActionError } from '@/services/actionError'
import type { Held, Reader, Taken } from './held'
import type { Start } from './start'
import type { SaveStatus } from '@/components/UI/SaveStatusIcon'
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
    // The key of a row that names it in an issue shown above its list, by the path of the list.
    const rowNames = new Map<string, string>()
    // Fields take the issues at their path and below it, lists only those at their own.
    const mountedBelow = new Map<string, number>()
    const mountedOwn = new Map<string, number>()
    const listeners = new Map<string, Set<Listener>>()
    const formListeners = new Set<Listener>()
    const changeListeners = new Set<Listener>()
    let generalErrors = NO_ERRORS
    let submitState: SubmitState = 'idle'
    let taken: Taken = takenFrom(held)
    let typedSinceSubmit = false
    // Counts the times the values were put back or taken anew, which makes anew the input of each uncontrolled kind.
    let generation = 0
    // After a refused submit the form is checked as its values change, so an error goes when it is put right.
    let refused = false
    let submitPressed = false
    // The changed fields left while a button that submits was held down, which its release checks.
    const leftWhilePressed = new Set<string>()
    // Counts the refused submits, so a tab holding a refused field is brought forward by each.
    let refusals = 0
    let saveStatus: SaveStatus = 'untouched'
    // Counts the changes, so an answer to a save or a submit of older values does not speak for newer ones.
    let changes = 0
    let saving = false
    // What was asked to be saved while a save was under way, read then, since its fields may be gone when it answers.
    let queued: { values: FormValues, changes: number } | undefined
    let saveTimer: ReturnType<typeof setTimeout> | undefined
    // The last run of the soft check, dropped as a reader it reads is set, which changes no value it can compare.
    let softRun: { values: FormValues, from: FormValues } | undefined
    let softFound: PlacedSoftIssue[] = []
    // What each reader the soft check reads made, so a change elsewhere does not make it again.
    const softReads = new WeakMap<Reader, unknown>()
    const softIssues = new Map<string, PlacedSoftIssue[]>()
    let partsSent: PartsSent | undefined
    // The button the last submit came from and what it sends, which outlast the form starting over, as its check mark does.
    let submittedFrom: string | undefined
    let sentByButton: FormValues = {}
    let nextSubmitFrom: { button: string, sends: FormValues } | undefined

    return {
        /**
         * Returns what unmounts the field. A field with no value yet starts as `emptyValue`, and so
         * does what it started from where that holds the object around it. A list takes only the
         * issues at its own path, a field also those below it.
         */
        mount: (path: string, emptyValue: unknown, takes: 'below' | 'own' = 'below') => {
            const counts = takes === 'below' ? mountedBelow : mountedOwn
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
         * Sets the value a field shows without having been given it, such as the first option of a
         * select that holds none of its options. Where the form holds nothing there yet, or holds no
         * change it has not saved, it marks nothing unsaved and saves nothing, and leaves what the
         * form started from as it was, for what reads it. Otherwise it follows a change, such as of
         * the value the options are made from, and is a change too, so discard puts back what the
         * form started from.
         */
        setShown: (path: string, value: unknown) => {
            if (!hasParentOf(held.values, path)) return
            const nothingYet = readValue(path) === undefined && readPath(start.from, path) === undefined
            // A form that saves itself never moves what it started from, so what is unsaved is what it has not yet saved.
            const followsChange = autosave ? saveStatus === 'unsaved' || saveStatus === 'saving' : unsaved()
            if (!nothingYet && followsChange) {
                write(path, value)
                change(path, { typed: false })
                return
            }
            write(path, value)
            start = withShown(start, path, value)
            checkSoftly()
        },

        /**
         * The keys of the rows of a list, in their order. They are made when first asked for, and stay the same until
         * rows are added, taken out or moved.
         */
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
            rowNames.set(path, key)
            return () => {
                rowNames.delete(path)
            }
        },

        /**
         * Checks a field that is left, once its value has been set, so that passing an untouched
         * field says nothing. After a refused submit every change has already checked it. A field
         * left by pressing a button that submits the form is checked when the press is released, see
         * `pressSubmit`. A form that saves itself saves at once.
         */
        leave: (path: string) => {
            if (autosave) void saveUnsaved()
            if (refused || !held.changed.has(path)) return
            if (submitPressed) leftWhilePressed.add(path)
            else checkLeft([path])
        },

        /**
         * A button that submits the form, or opens the confirmation that does, is held down, until
         * `releaseSubmit`. A field left meanwhile is not checked, so its error does not go or come and
         * move the button from under the pointer before the click lands.
         */
        pressSubmit: () => {
            submitPressed = true
        },

        /**
         * Checks the fields left while the button was held, unless a refused submit has shown every
         * issue, so a press dragged off the button, which submits nothing, still checks them.
         */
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

        submitState: () => submitState,

        saveStatus: () => saveStatus,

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
         * too, so defaults given before they are saved do not start it over. Does nothing while
         * no submit may start, as the one under way, or whose success shows, is not from it.
         */
        submitFrom: (button: string, sends: object) => {
            if (!takesSubmit()) return
            submittedFrom = button
            sentByButton = { ...sends }
            nextSubmitFrom = { button, sends: sentByButton }
            Object.entries(sends).forEach(([name, value]) => {
                write(name, value)
                change(name)
            })
            notifyForm()
        },

        submittedFrom: () => submittedFrom,

        /**
         * Gives the values to submit and marks the submit as under way. Gives nothing while one is
         * under way, or while its success still shows and the user has changed nothing since, so
         * that a second click cannot save the same twice, or when the values are refused, whose issues
         * are then shown. A submit that no button said it is from, as one from `Form.SubmitButton`,
         * sends nothing a button sent before.
         */
        startSubmit: (): FormValues | undefined => {
            if (!takesSubmit()) return undefined
            submittedFrom = nextSubmitFrom?.button
            sentByButton = nextSubmitFrom?.sends ?? {}
            nextSubmitFrom = undefined
            const submitted = submittedValues()
            const issues = check(submitted)
            if (issues.length > 0) {
                refuse(issues)
                return undefined
            }
            showIssues([])
            taken = takenFrom(held)
            typedSinceSubmit = false
            setSubmitState('pending')
            return submitted
        },

        refuse,

        /**
         * Refuses a submit the server has saved, which never puts back what the form started from, since
         * the values are what is saved.
         */
        refuseSaved: (issues: ErrorMessage[]) => refuse(issues, { revert: false }),

        /**
         * What was submitted is what the form now starts from, but for the files sent, which an input
         * cannot be given again: those it holds no more, unless another has been picked meanwhile.
         */
        succeed: () => {
            refused = false
            start = { ...start, from: withoutFiles(taken.values) }
            start = {
                ...start,
                softFrom: softCheck ? softCheck.settle(start.from, start.softFrom) : start.softFrom,
                shown: new Map(),
            }
            dropFilesSent(taken.values)
            held = settledTaken(held, taken)
            checkSoftly()
            notifyChange()
            setSubmitState('succeeded')
        },

        /** How many parts of a list sent in parts have been saved, of how many, and nothing while none is being sent. */
        partsSent: () => partsSent,

        setPartsSent: (sent: PartsSent | undefined) => {
            partsSent = sent
            notifyForm()
        },

        /**
         * Takes a part of the list at `path` that the server has saved out of the list, and out of what the submit
         * under way sends, so a refusal of a later part leaves only what was not saved.
         */
        takeSent: (path: string, part: unknown[]) => {
            const left = (values: FormValues) => withoutItems(listAt(values, path), part)
            taken = { ...taken, values: withPath(taken.values, path, left(taken.values)) }
            write(path, left(held.values))
            notifyChange()
        },

        clearSuccess: () => {
            if (submitState === 'succeeded') setSubmitState('idle')
        },

        /** Puts back what the form started from or last saved. */
        discard: () => startOver(start.from, start.softFrom),

        /**
         * Takes default values given again, such as those of a page refreshed after a save, when
         * they differ from the last ones. With nothing unsaved the form starts over from them, and
         * so does a form that saves itself which has saved what it holds, and otherwise they are
         * what discard puts back. A reader that reads what they hold, also when
         * they are the same as the last ones, is then no longer unsaved, so the next defaults may
         * start the form over.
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
            if (autosave && saveStatus === 'saved' && unsaved()) {
                startOver(defaults)
                return
            }
            checkSoftly()
            notifyChange()
        },
    }

    function checkLeft(paths: string[]) {
        if (paths.length === 0) return
        const issues = check(submittedValues())
        paths.forEach(path => setFieldErrors(
            path,
            issues.filter(issue => fieldOf(issue) === path).map(issue => namedAt(issue, path)),
        ))
    }

    function unsaved() {
        return isUnsaved(held, start)
    }

    /**
     * What was typed while a submit was under way is not in it, so it may be submitted while the success still shows.
     * Defaults given meanwhile, or a value a field shows by itself, are not typed, and a second click does not send them.
     */
    function takesSubmit() {
        return submitState === 'idle' || (submitState === 'succeeded' && typedSinceSubmit && unsaved())
    }

    /** Whether the soft check reads the value at this path, and so speaks for the field there. */
    function softChecks(path: string) {
        return softCheck?.keys.includes(topKeyOf(path)) ?? false
    }

    function change(path: string, { typed } = { typed: true }) {
        held = { ...held, changed: withEntry(held.changed, path, true) }
        changes += 1
        if (typed) typedSinceSubmit = true
        // The success is of the values before the change, and what is typed may be submitted at once.
        if (typed && submitState === 'succeeded') setSubmitState('idle')
        notifyChange()
        checkSoftly()
        if (refused) showIssues(check(submittedValues()))
        if (!autosave) return
        // The timer, or a leave, reads the newer values when it saves.
        queued = undefined
        setSaveStatus('unsaved')
        clearTimeout(saveTimer)
        saveTimer = setTimeout(() => void saveUnsaved(), autosave.delayMs)
    }

    /**
     * Saves the values of a form that saves itself, when there is a change it has not saved or a
     * save that failed. One save is under way at a time. Asked while one is, it reads the values
     * then, and sends them once that save has answered, unless a later change has replaced them.
     * A failed save is tried again by the next change or leave, and by nothing else, unless the
     * form reverted, which left nothing to try again.
     */
    async function saveUnsaved() {
        clearTimeout(saveTimer)
        const retries = saveStatus === 'failed' && !revertToDefaultsOnError
        if (!autosave || (saveStatus !== 'unsaved' && !retries)) return
        if (saving) {
            queued = { values: submittedValues(), changes }
            return
        }
        await save(autosave.save, submittedValues(), changes)
    }

    async function save(send: Autosave['save'], submitted: FormValues, savedChanges: number) {
        const issues = check(submitted)
        if (issues.length > 0) {
            revertIfAsked()
            refused = true
            showIssues(issues)
            setSaveStatus('failed')
            return
        }

        saving = true
        showIssues([])
        setSaveStatus('saving')
        let refusal: ErrorMessage[]
        try {
            refusal = await send(submitted)
        } catch {
            refusal = actionErrorMessages(createActionError('UNKNOWN ERROR'))
        } finally {
            saving = false
        }
        if (refusal.length === 0) {
            start = { ...start, savedItself: withoutFiles({ ...start.savedItself ?? start.from, ...submitted }) }
            dropFilesSent(submitted)
        }
        if (changes !== savedChanges) {
            setSaveStatus('unsaved')
            const next = queued
            queued = undefined
            if (next) await save(send, next.values, next.changes)
            return
        }
        const failed = refusal.length > 0
        if (failed) revertIfAsked()
        refused = failed
        showIssues(refusal)
        setSaveStatus(failed ? 'failed' : 'saved')
    }

    /** Puts back what the form started from or last saved, when it reverts on a refusal. */
    function revertIfAsked() {
        const { savedItself, from, softFrom } = start
        if (revertToDefaultsOnError) startOver(savedItself ?? from, savedItself ?? softFrom)
    }

    /**
     * The files saved are held no more, since an input cannot be given one again, and a save asked for
     * meanwhile does not send them again, unless another has been picked since.
     */
    function dropFilesSent(sent: FormValues) {
        pathsOfFiles(sent).forEach(path => {
            const file = readPath(sent, path)
            if (queued) queued = { ...queued, values: withoutFileSent(queued.values, path, file) }
            const left = withoutFileSent(held.values, path, file)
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

    /** Starts over from `from`, with `softFrom` as what the soft check takes it to have started from. */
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

    /**
     * The values of every top-level key with a field or a list mounted at it or below it, or in `alwaysSent`, whole,
     * and what the button pressed last sends.
     */
    function submittedValues(): FormValues {
        const mountedPaths = [...Array.from(mountedBelow.keys()), ...Array.from(mountedOwn.keys())]
        const sent = Array.from(new Set([...mountedPaths.map(topKeyOf), ...alwaysSent]))
        const read = valuesRead(held.values, held.readers)
        return { ...Object.fromEntries(sent.map(key => [key, read[key]])), ...sentByButton }
    }

    function refuse(issues: ErrorMessage[], { revert } = { revert: true }) {
        if (revert) revertIfAsked()
        refused = true
        refusals += 1
        showIssues(issues)
        notifyForm()
        setSubmitState('idle')
    }

    /** Each issue lands at the mounted field it names, and with the general ones when it names none such. */
    function showIssues(issues: ErrorMessage[]) {
        const byField = new Map<string, ErrorMessage[]>()
        const general: ErrorMessage[] = []
        issues.forEach(issue => {
            const path = fieldOf(issue)
            if (path === undefined) general.push(issue)
            else byField.set(path, [...(byField.get(path) ?? []), namedAt(issue, path)])
        })

        const named = Array.from(held.errors.keys()).concat(Array.from(byField.keys()))
        named.forEach(path => setFieldErrors(path, byField.get(path) ?? NO_ERRORS))
        if (sameIssues(generalErrors, general)) return
        generalErrors = general
        notifyForm()
    }

    /** The mounted field an issue is shown at: the one with the longest path that begins the issue's path. */
    function fieldOf(issue: ErrorMessage) {
        const issuePath = issue.path?.join('.')
        if (!issuePath) return undefined
        const atIssue = mountedOwn.has(issuePath) ? [issuePath] : []
        return [...atIssue, ...Array.from(mountedBelow.keys()).filter(path => isAtOrBelow(issuePath, path))]
            .sort((one, other) => other.length - one.length)
            .at(0)
    }

    /**
     * The issue as the field at `path` shows it: named by the rows it is about of the lists below the
     * field that name their rows, where such a list has more than one, as `VIP: Kvoten må ha et navn`.
     */
    function namedAt(issue: ErrorMessage, path: string) {
        const issuePath = issue.path?.join('.') ?? ''
        const names = Array.from(rowNames.entries())
            .filter(([listPath]) => isAtOrBelow(listPath, path) && isBelow(issuePath, listPath))
            .sort(([one], [other]) => one.length - other.length)
            .flatMap(([listPath, key]) => {
                const [position] = issuePath.slice(listPath.length + 1).split('.')
                const name = readPath(held.values, `${listPath}.${position}.${key}`)
                return listAt(held.values, listPath).length > 1 && typeof name === 'string' ? [name] : []
            })
        return names.length > 0 ? { ...issue, message: `${names.join(', ')}: ${issue.message}` } : issue
    }

    /**
     * Runs the soft check on the values as they are held, every one and not only those of a mounted
     * field, with what the readers at the names it reads make, when they or what the form started
     * from have changed since it last ran, and places what it found at the fields mounted now.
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
        const byField = new Map<string, PlacedSoftIssue[]>()
        softFound.forEach(issue => {
            const path = fieldOf(issue)
            if (path !== undefined) byField.set(path, [...(byField.get(path) ?? []), issue])
        })
        const named = Array.from(softIssues.keys()).concat(Array.from(byField.keys()))
        named.forEach(path => {
            const placed = byField.get(path) ?? NO_SOFT_ISSUES
            if (sameSoftIssues(softIssues.get(path) ?? NO_SOFT_ISSUES, placed)) return
            if (placed.length > 0) softIssues.set(path, placed)
            else softIssues.delete(path)
            notifyPath(path)
        })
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

    // Errors that say the same keep their array, so what shows them is not rendered again.
    function setFieldErrors(path: string, errors: ErrorMessage[]) {
        if (sameIssues(held.errors.get(path) ?? NO_ERRORS, errors)) return
        held = {
            ...held,
            errors: errors.length > 0 ? withEntry(held.errors, path, errors) : without(held.errors, at => at === path),
        }
        notifyPath(path)
    }

    function setSubmitState(state: SubmitState) {
        if (submitState === state) return
        submitState = state
        notifyForm()
    }

    function setSaveStatus(status: SaveStatus) {
        if (saveStatus === status) return
        saveStatus = status
        notifyForm()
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
        if (submitState === 'succeeded') notifyForm()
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

type Listener = () => void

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

function sameSoftIssues(left: PlacedSoftIssue[], right: PlacedSoftIssue[]) {
    return sameIssues(left, right) && left.every((issue, index) => (
        issue.level === right[index].level && issue.order === right[index].order
    ))
}

function sameIssues(left: ErrorMessage[], right: ErrorMessage[]) {
    return left.length === right.length && left.every((issue, index) => (
        issue.message === right[index].message && issue.path?.join('.') === right[index].path?.join('.')
    ))
}
