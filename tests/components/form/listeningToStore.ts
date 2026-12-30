import type { FormStore } from '@/components/Form/formStore'

type Listener<Path extends string> = Path | 'form' | 'changes'

/** Who a telling reaches. Each is told once at most, unless `atMost` says how often. */
export type Reaches<Path extends string> = {
    told: Listener<Path>[],
    atMost?: Partial<Record<Listener<Path>, number>>,
}

/**
 * Listens to a store as every part of a form does: at each path given, to the form and to its changes. What it gives
 * says who has been told since, who was told more often than `atMost`, and who last read something else than stands now.
 */
export function listeningTo<Path extends string>(store: FormStore, paths: Path[]) {
    const listeners: { name: Listener<Path>, read: () => unknown, subscribe: (listener: () => void) => void }[] = [
        ...paths.map(path => ({
            name: path,
            read: () => [store.value(path), store.errors(path), store.softIssues(path)],
            subscribe: (listener: () => void) => void store.subscribeToField(path, listener),
        })),
        {
            name: 'form' as const,
            read: () => [
                store.submitState(),
                store.takesSubmit(),
                store.saveStatus(),
                store.generalErrors(),
                store.partsSent(),
                store.submittedFrom(),
                store.refusals(),
                store.generation(),
            ],
            subscribe: listener => void store.subscribeToForm(listener),
        },
        { name: 'changes' as const, read: store.unsaved, subscribe: listener => void store.subscribeToChanges(listener) },
    ]
    const heard = listeners.map(({ name, read, subscribe }) => {
        const reads: string[] = []
        subscribe(() => reads.push(asText(read())))
        return { name, read, reads }
    })
    return (atMost: Reaches<Path>['atMost'] = {}) => ({
        told: heard.filter(({ reads }) => reads.length > 0).map(({ name }) => name),
        toldTooOften: heard
            .filter(({ name, reads }) => reads.length > (atMost[name] ?? 1))
            .map(({ name, reads }) => `${name}, ${reads.length} times`),
        readStale: heard
            .filter(({ read, reads }) => reads.length > 0 && reads.at(-1) !== asText(read()))
            .map(({ name }) => name),
    })
}

/** What `listeningTo` gives when a telling reaches these and no others. */
export function reaching<Path extends string>({ told }: Reaches<Path>) {
    return { told, toldTooOften: [], readStale: [] }
}

function asText(read: unknown) {
    return JSON.stringify(read, (_, value: unknown) => (value === undefined ? 'nothing' : value))
}
