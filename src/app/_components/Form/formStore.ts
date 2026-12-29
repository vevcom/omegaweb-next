import { pathsOfFiles, readPath, samePathValue, withoutFileSent, withoutPath, withPath } from './paths'
import { actionErrorMessages, createActionError } from '@/services/actionError'
import type { SaveStatus } from '@/components/UI/SaveStatusIcon'
import type { ErrorMessage } from '@/services/error'
import type { SoftIssue } from '@/services/softCheck'

const NO_ERRORS: ErrorMessage[] = []

const NO_SOFT_ISSUES: PlacedSoftIssue[] = []

/**
 * What one rendered submitter holds: its values as one object shaped like the schema's input, read
 * and written by path (`variants.1.quotas.0.places`). A field subscribes to its own path, and is
 * notified of a write at it, above it or below it, and of nothing else. `check` gives the issues
 * that stand in the way of submitting the values, and none when they may be submitted.
 * `defaultValues` are what the form starts from. With `autosave` the form saves itself, see
 * `saveUnsaved`. A field may set a reader, a value that is costly to make, which is made only when
 * it is read. So a reader set by a change counts as unsaved until it is found to read what the form
 * starts from, by a submit that saved it or by defaults given again. With `softCheck` the values
 * are checked as they change, with what the form started from, and what it finds is shown at the
 * fields and never stands in the way of a submit. With `revertToDefaultsOnError` a refused submit or
 * save, by the check or by the server, puts back what the form started from or last saved, and
 * shows why it was refused. `alwaysSent` are keys sent with every submit and save, also with no
 * field at them, as the discriminator of the member of a union the form is of.
 *
 * A list keeps a key for each of its rows, so that a row is told apart from the rows around it when
 * one above it is taken out. A list written whole gets new keys.
 */
export function createFormStore(
    check: (values: FormValues) => ErrorMessage[],
    defaultValues: FormValues = {},
    autosave?: Autosave,
    softCheck?: SoftChecking,
    { revertToDefaultsOnError = false, alwaysSent = [] }: StoreOptions = {},
) {
    let values = defaultValues
    // What the form started from or last saved, which unsaved is measured against and discard goes back to.
    let starting = defaultValues
    let lastDefaults = defaultValues
    // What the soft check takes the form to have started from: after a save, what the save left, not what it sent.
    let softStartedFrom = defaultValues
    // What a form that saves itself last saved, since it never moves what it started from. Defaults given since are newer.
    let savedItself: FormValues | undefined
    // What a field shows without having been given it, by path, with what the form started from there then.
    // It belongs to that start: a save, after which the form starts from what it sent, drops it, and so
    // do defaults given again that hold another value there.
    const shownAtStart = new Map<string, { from: unknown, shown: unknown }>()
    const readers = new Map<string, () => unknown>()
    // Counts the readers set at a name the soft check reads, since a reader changes no value it can compare.
    let softReaderChanges = 0
    // The paths of the readers set by a change, each with the count of changes it was set at.
    const changedReaders = new Map<string, number>()
    const listKeys = new Map<string, number[]>()
    let nextKey = 0
    // The key of a row that names it in an issue shown above its list, by the path of the list.
    const rowNames = new Map<string, string>()
    // Fields take the issues at their path and below it, lists only those at their own.
    const mountedBelow = new Map<string, number>()
    const mountedOwn = new Map<string, number>()
    const fieldErrors = new Map<string, ErrorMessage[]>()
    const listeners = new Map<string, Set<Listener>>()
    const changed = new Set<string>()
    const formListeners = new Set<Listener>()
    const changeListeners = new Set<Listener>()
    let generalErrors = NO_ERRORS
    let submitState: SubmitState = 'idle'
    let submitting = values
    let submittingChanges = 0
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
    // What a button of a form that saves itself sends beside the fields, until a save that sent it has succeeded.
    let sentAlong: FormValues | undefined
    // What the soft check found in the values it was last run on, each placed at the mounted field it names.
    let softChecked: FormValues | undefined
    let softCheckedFrom: FormValues | undefined
    let softCheckedReaderChanges = 0
    // What each reader at a name the soft check reads made, so a change elsewhere does not make it again. A reader
    // set again may make something else, also when it is the same function.
    const softReads = new WeakMap<() => unknown, unknown>()
    let softFound: PlacedSoftIssue[] = []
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
            if (emptyValue !== undefined && readValue(path) === undefined && holdsParentOf(values, path)) {
                values = withPath(values, path, emptyValue)
                if (holdsParentOf(starting, path) && readPath(starting, path) === undefined) {
                    starting = withPath(starting, path, emptyValue)
                }
                if (holdsParentOf(softStartedFrom, path) && readPath(softStartedFrom, path) === undefined) {
                    softStartedFrom = withPath(softStartedFrom, path, emptyValue)
                }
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
        savedValue: (path: string) => readPath(starting, path),

        setValue: (path: string, value: unknown) => {
            write(path, value)
            change(path)
        },

        /** Sets a value that is made only when the form reads it, such as the markdown of an editor. */
        setReader: (path: string, read: () => unknown) => {
            readers.set(path, read)
            softReads.delete(read)
            changedReaders.set(path, changes + 1)
            if (softChecks(path)) softReaderChanges += 1
            change(path)
        },

        /** Sets what a field starts from as a reader, which is no change, such as the markdown of an editor's html. */
        startFromReader: (path: string, read: () => unknown) => {
            readers.set(path, read)
            softReads.delete(read)
            if (!softChecks(path)) return
            softReaderChanges += 1
            checkSoftly()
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
            if (!holdsParentOf(values, path)) return
            const nothingYet = readValue(path) === undefined && readPath(starting, path) === undefined
            // A form that saves itself never moves what it started from, so what is unsaved is what it has not yet saved.
            const followsChange = autosave ? saveStatus === 'unsaved' || saveStatus === 'saving' : unsaved()
            if (!nothingYet && followsChange) {
                write(path, value)
                change(path, { typed: false })
                return
            }
            write(path, value)
            shownAtStart.set(path, { from: readPath(starting, path), shown: value })
            checkSoftly()
        },

        /** The keys of the rows of a list, in their order. They stay the same until rows are added, taken out or moved. */
        keys: (path: string) => {
            const rows = readPath(values, path)
            const length = Array.isArray(rows) ? rows.length : 0
            const kept = listKeys.get(path)
            if (kept?.length === length) return kept
            const keys = Array.from({ length }, () => nextKey++)
            listKeys.set(path, keys)
            return keys
        },

        addRow: (path: string, row: unknown) => {
            const rows = readList(path)
            const keys = [...readKeys(path), nextKey++]
            values = withPath(values, path, [...rows, row])
            listKeys.set(path, keys)
            notify(path)
            change(path)
        },

        removeRow: (path: string, index: number) => {
            const order = readList(path).map((_, position) => position).filter(position => position !== index)
            reorder(path, order)
        },

        /** Puts the rows of a list in the order of `keys`, which holds the key of each row once. */
        moveRows: (path: string, keys: number[]) => {
            const kept = readKeys(path)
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
            if (refused || !changed.has(path)) return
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

        errors: (path: string) => fieldErrors.get(path) ?? NO_ERRORS,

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

        /**
         * Saves a form that saves itself at once, also with nothing changed, with `sends` beside the fields. Asked while a
         * save is under way it is sent with the next, and a later change does not take it away. Only a save that is
         * refused and reverts does.
         */
        saveWith: (sends: object) => {
            sentAlong = { ...sentAlong, ...sends }
            changes += 1
            queued = undefined
            setSaveStatus('unsaved')
            void saveUnsaved()
        },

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
            submitting = Array.from(changedReaders.keys())
                .reduce((made, path) => withPath(made, path, readValue(path)), values)
            submittingChanges = changes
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
            starting = withoutFiles(submitting)
            if (softCheck) softStartedFrom = softCheck.settle(starting, softStartedFrom)
            shownAtStart.clear()
            dropFilesSent(submitting)
            Array.from(changedReaders.entries())
                .filter(([, setAt]) => setAt <= submittingChanges)
                .forEach(([path]) => settleReader(path, readPath(submitting, path)))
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
            submitting = withPath(submitting, path, withoutItems(readListIn(submitting, path), part))
            write(path, withoutItems(readList(path), part))
            notifyChange()
        },

        clearSuccess: () => {
            if (submitState === 'succeeded') setSubmitState('idle')
        },

        /** Puts back what the form started from or last saved. */
        discard: () => startOver(starting, softStartedFrom),

        /**
         * Takes default values given again, such as those of a page refreshed after a save, when
         * they differ from the last ones. With nothing unsaved the form starts over from them, and
         * so does a form that saves itself which has saved what it holds, and otherwise they are
         * what discard puts back. A reader that reads what they hold, also when
         * they are the same as the last ones, is then no longer unsaved, so the next defaults may
         * start the form over.
         */
        takeDefaults: (defaults: FormValues) => {
            if (samePathValue(defaults, lastDefaults)) {
                if (settleReadersHolding(defaults)) {
                    checkSoftly()
                    notifyChange()
                }
                return
            }
            lastDefaults = defaults
            if (!unsaved()) {
                startOver(defaults)
                return
            }
            starting = defaults
            softStartedFrom = defaults
            savedItself = undefined
            Array.from(shownAtStart.entries())
                .filter(([path, { from }]) => !samePathValue(readPath(starting, path), from))
                .forEach(([path]) => shownAtStart.delete(path))
            settleReadersHolding(defaults)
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
        return changedReaders.size > 0 || !samePathValue(values, startingAsShown())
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
        return softCheck?.keys.includes(path.split('.')[0]) ?? false
    }

    /** What the form started from, with what a field shows there while it still holds it, so it holds no change there. */
    function startingAsShown() {
        return Array.from(shownAtStart.entries()).reduce((shown, [path, { shown: value }]) => {
            const stillShown = samePathValue(readPath(values, path), value)
            return holdsParentOf(shown, path) && stillShown ? withPath(shown, path, value) : shown
        }, starting)
    }

    /** What a changed reader reads is held as its value, which is no longer unsaved. */
    function settleReader(path: string, read: unknown) {
        values = withPath(values, path, read)
        changedReaders.delete(path)
    }

    /** Settles each changed reader that reads what `held` holds at its path, and says whether one did. */
    function settleReadersHolding(held: FormValues) {
        const settling = Array.from(changedReaders.keys()).flatMap(path => {
            const read = readValue(path)
            return samePathValue(read, readPath(held, path)) ? [{ path, read }] : []
        })
        settling.forEach(({ path, read }) => settleReader(path, read))
        return settling.length > 0
    }

    function change(path: string, { typed } = { typed: true }) {
        changed.add(path)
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
        const along = sentAlong
        const sent = { ...submitted, ...along }
        const issues = check(sent)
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
            refusal = await send(sent)
        } catch {
            refusal = actionErrorMessages(createActionError('UNKNOWN ERROR'))
        } finally {
            saving = false
        }
        if (refusal.length === 0) {
            if (sentAlong === along) sentAlong = undefined
            savedItself = withoutFiles({ ...savedItself ?? starting, ...submitted })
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
        if (!revertToDefaultsOnError) return
        sentAlong = undefined
        startOver(savedItself ?? starting, savedItself ?? softStartedFrom)
    }

    /**
     * The files saved are held no more, since an input cannot be given one again, and a save asked for
     * meanwhile does not send them again, unless another has been picked since.
     */
    function dropFilesSent(sent: FormValues) {
        pathsOfFiles(sent).forEach(path => {
            const file = readPath(sent, path)
            if (queued) queued = { ...queued, values: withoutFileSent(queued.values, path, file) }
            const left = withoutFileSent(values, path, file)
            if (left === values) return
            values = left
            notify(path)
        })
    }

    function readValue(path: string) {
        const reader = readers.get(path)
        return reader ? reader() : readPath(values, path)
    }

    function readList(path: string): unknown[] {
        return readListIn(values, path)
    }

    function readKeys(path: string) {
        const kept = listKeys.get(path)
        const length = readList(path).length
        return kept?.length === length ? kept : Array.from({ length }, () => nextKey++)
    }

    // A value written over a list, or over what holds one, gives that list new keys, and its rows lose their errors.
    function write(path: string, value: unknown) {
        values = withPath(values, path, value)
        Array.from(readers.keys()).filter(key => isAtOrBelow(key, path)).forEach(key => {
            readers.delete(key)
            changedReaders.delete(key)
        })
        Array.from(listKeys.keys()).filter(key => isAtOrBelow(key, path)).forEach(key => listKeys.delete(key))
        Array.from(fieldErrors.keys()).filter(key => isBelow(key, path)).forEach(key => fieldErrors.delete(key))
        notify(path)
    }

    /**
     * Puts the rows of a list in the order of `order`, their old places, and drops those it leaves
     * out, with their keys, their errors, their readers and what of them was changed.
     */
    function reorder(path: string, order: number[]) {
        const rows = readList(path)
        const keys = readKeys(path)
        values = withPath(values, path, order.map(position => rows[position]))
        listKeys.set(path, order.map(position => keys[position]))
        moveBelow(listKeys, path, order)
        moveBelow(fieldErrors, path, order)
        moveBelow(readers, path, order)
        moveBelow(changedReaders, path, order)
        movePathsBelow(changed, path, order)
        notify(path)
        change(path)
    }

    /** Starts over from `from`, with `softFrom` as what the soft check takes it to have started from. */
    function startOver(from: FormValues, softFrom = from) {
        values = from
        starting = from
        softStartedFrom = softFrom
        savedItself = undefined
        shownAtStart.clear()
        readers.clear()
        changedReaders.clear()
        listKeys.clear()
        fieldErrors.clear()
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
        const sent = Array.from(new Set([...mountedPaths.map(path => path.split('.')[0]), ...alwaysSent]))
        const read = Array.from(readers.entries()).reduce((made, [path, reader]) => withPath(made, path, reader()), values)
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

        const named = Array.from(fieldErrors.keys()).concat(Array.from(byField.keys()))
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
                const name = readPath(values, `${listPath}.${position}.${key}`)
                return readList(listPath).length > 1 && typeof name === 'string' ? [name] : []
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
        const readerChanged = softCheckedReaderChanges !== softReaderChanges
        if (softChecked !== values || softCheckedFrom !== softStartedFrom || readerChanged) {
            softChecked = values
            softCheckedFrom = softStartedFrom
            softCheckedReaderChanges = softReaderChanges
            const read = Array.from(readers.entries())
                .filter(([path]) => softChecks(path))
                .reduce((made, [path, reader]) => withPath(made, path, softRead(reader)), values)
            softFound = softCheck.issues(read, softStartedFrom).map((issue, order) => ({ ...issue, order }))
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

    function softRead(reader: () => unknown) {
        if (!softReads.has(reader)) softReads.set(reader, reader())
        return softReads.get(reader)
    }

    // Errors that say the same keep their array, so what shows them is not rendered again.
    function setFieldErrors(path: string, errors: ErrorMessage[]) {
        if (sameIssues(fieldErrors.get(path) ?? NO_ERRORS, errors)) return
        if (errors.length > 0) fieldErrors.set(path, errors)
        else fieldErrors.delete(path)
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

function isAtOrBelow(path: string, above: string) {
    return path === above || isBelow(path, above)
}

function isBelow(path: string, above: string) {
    return path.startsWith(`${above}.`)
}

/** The values with no file, a file in a list taken out of it, since an input cannot be given one again. */
function withoutFiles(values: FormValues) {
    return pathsOfFiles(values).reverse().reduce((made, path) => withoutPath(made, path), values)
}

function readListIn(held: FormValues, path: string): unknown[] {
    const rows = readPath(held, path)
    return Array.isArray(rows) ? rows : []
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

function holdsParentOf(values: FormValues, path: string) {
    const parent = path.split('.').slice(0, -1).join('.')
    if (parent === '') return true
    const held = readPath(values, parent)
    return typeof held === 'object' && held !== null
}

/** Moves what a map holds below the rows of a list to their new positions, and drops what was below a row left out. */
function moveBelow<Value>(map: Map<string, Value>, listPath: string, order: number[]) {
    const moved = Array.from(map.entries()).filter(([path]) => isBelow(path, listPath))
    moved.forEach(([path]) => map.delete(path))
    moved.forEach(([path, value]) => {
        const to = movedPath(path, listPath, order)
        if (to !== undefined) map.set(to, value)
    })
}

/** Moves the paths below the rows of a list to their new positions, and drops those below a row left out. */
function movePathsBelow(paths: Set<string>, listPath: string, order: number[]) {
    const moved = Array.from(paths).filter(path => isBelow(path, listPath))
    moved.forEach(path => paths.delete(path))
    moved.flatMap(path => movedPath(path, listPath, order) ?? []).forEach(path => paths.add(path))
}

/** Where a path below a row of a list is once the rows are in the order of `order`, and nothing when its row is left out. */
function movedPath(path: string, listPath: string, order: number[]) {
    const [position, ...rest] = path.slice(listPath.length + 1).split('.')
    const to = order.indexOf(Number(position))
    return to < 0 ? undefined : [`${listPath}.${to}`, ...rest].join('.')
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
