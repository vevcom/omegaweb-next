import { useOwnStore } from './Field'
import { actionErrorMessages, actionErrorText, createActionError } from '@/services/actionError'
import { useContext, useLayoutEffect, useRef } from 'react'
import type { FormStore } from './formStore'
import type { Awaitable } from '@/lib/awaitable'
import type { ActionReturn } from '@/services/actionTypes'
import type { Context, ReactNode } from 'react'

export function makeStep<Data, Result>(
    OwnStoreContext: Context<FormStore | null>,
    OwnStepsContext: Context<Steps<Data, Result> | null>,
): StepOf<Data, Result> {
    return function Step(props) {
        useOwnStore(OwnStoreContext, 'A step')
        const steps = useContext(OwnStepsContext)
        // Read when the step runs, so a step given new functions needs no memoising.
        const latest = useRef(props)
        useLayoutEffect(() => {
            latest.current = props
        })
        useLayoutEffect(() => {
            steps?.add(latest)
            return () => {
                steps?.delete(latest)
            }
        }, [steps])
        if (!steps) throw new Error('A step is inside a form that saves itself, which runs none.')
        return null
    }
}

/** Runs each `beforeSave`, `send` and each `afterSave`, and gives undefined when one refused, which stops the rest. */
export async function saveThroughSteps<Data, Result>(
    store: FormStore,
    submitted: Data,
    steps: Steps<Data, Result>,
    send: (values: Data) => Promise<ActionReturn<Result>>,
): Promise<{ values: Data, result: Result } | undefined> {
    // A step mounted while the submit is under way runs from the next, so none runs half of one.
    const ofThisSubmit = Array.from(steps)

    const refusedBefore = await runSteps(ofThisSubmit, steps, step => step.beforeSave?.(submitted))
    if (refusedBefore !== undefined) {
        store.refuse([{ message: refusedBefore }])
        return undefined
    }
    const result = await send(submitted)
    const parts = store.partsSent()
    if (parts) store.setPartsSent(undefined)
    if (!result.success) {
        // What the server refused is the form's error, whatever comes of the steps, so each runs also after one that throws.
        for (const step of parts ? ofThisSubmit : []) {
            await runSteps([step], steps, ({ afterPartRefused }) => afterPartRefused?.())
        }
        store.refuse(actionErrorMessages(result))
        return undefined
    }
    const refusedAfter = await runSteps(ofThisSubmit, steps, step => step.afterSave?.(result.data, submitted))
    if (refusedAfter !== undefined) {
        store.refuseSaved([{ message: refusedAfter }])
        return undefined
    }

    store.succeed()
    return { values: submitted, result: result.data }
}

/**
 * What a form runs and awaits around its save, placed inside it. Each function is given the values sent. It refuses by
 * giving a message, which is the form's error, and lets the save go on by giving nothing. A refusal after the save
 * leaves the form unsaved with the values as sent, also with `revertToDefaultsOnError`. A step must settle, since the
 * form waits for it.
 */
export type StepOf<Data, Result> = (props: StepProps<Data, Result>) => ReactNode

type StepProps<Data, Result> = {
    beforeSave?: (values: Data) => Awaitable<string | void>,
    afterSave?: (result: Result, values: Data) => Awaitable<string | void>,
    /**
     * Run in place of `afterSave` when the server refuses a part of a list sent in parts. The parts before it are saved,
     * and some of its own items may be. It is for showing what was saved, and cannot refuse.
     */
    afterPartRefused?: () => Awaitable<void>,
    /**
     * Whether its functions run also when the step is gone by then, as when the pop-up is closed while the save is
     * under way. It is for what is outside the form.
     */
    runsWhenGone?: boolean,
}

/** The steps a form has mounted, in the order they were, each with the functions it was last given. */
export type Steps<Data, Result> = Set<MountedStep<Data, Result>>

type MountedStep<Data, Result> = { current: StepProps<Data, Result> }

/** The message of the first step that refuses, a step that throws refusing as an action that throws does. */
async function runSteps<Data, Result>(
    ofThisSubmit: MountedStep<Data, Result>[],
    mounted: Steps<Data, Result>,
    run: (step: StepProps<Data, Result>) => Awaitable<string | void>,
): Promise<string | undefined> {
    for (const step of ofThisSubmit) {
        const isGone = !mounted.has(step)
        if (isGone && !step.current.runsWhenGone) continue
        try {
            const refusal = await run(step.current)
            if (typeof refusal === 'string') return refusal
        } catch {
            return actionErrorText(createActionError('UNKNOWN ERROR'))
        }
    }
    return undefined
}
