import { defineErrors } from '@/lib/errors/defineErrors'

/** What the system refuses a call with that was put together wrongly, for the one who wrote it, in English alone. */
export const serviceOperationErrors = defineErrors('serviceOperation', {
    calledForNobody: { kind: 'SERVER ERROR', text: { nb: 'A call was handed neither a session nor a caller.' } },
    callerOfNoOperation: { kind: 'SERVER ERROR', text: { nb: 'A call was handed a caller that no operation made.' } },
    opensInsideTransaction: {
        kind: 'SERVER ERROR',
        text: {
            nb: 'Service operation is configured to open a transaction, '
                + 'but the prisma client in the context is a transaction client.',
        },
    },
    notExternallyCallable: {
        kind: 'UNAUTHENTICATED',
        text: { nb: 'This service operation is not externally callable.' },
    },
    takesNoParams: {
        kind: 'BAD PARAMETERS',
        text: { nb: 'Service operation recieved params, but has no params schema.' },
    },
    takesNoData: {
        kind: 'BAD PARAMETERS',
        text: { nb: 'Service operation recieved data, but has no data schema. 1' },
    },
    argumentsMissing: { kind: 'SERVER ERROR', text: { nb: 'Service operation recieved invalid arguments.' } },
    notOwned: {
        kind: 'DISSALLOWED',
        text: {
            nb: 'This resource cannot be accessed through this implementation '
                + 'as the resource implementing this resource does not own it.',
        },
    },
    asksOfArguments: {
        kind: 'SERVER ERROR',
        text: { nb: 'Only an operation without arguments is asked whom it lets in.' },
    },
    entersNoRead: { kind: 'SERVER ERROR', text: { nb: 'A forward tried to enter what is no read.' } },
    asksOfNoOperation: {
        kind: 'SERVER ERROR',
        text: { nb: 'A forward asked of what is no operation whether it may enter.' },
    },
})

export const retryGuardErrors = defineErrors('retryGuard', {
    invalidKey: {
        kind: 'BAD PARAMETERS',
        text: {
            nb: 'Nøkkelen forespørselen ble sendt med, er ugyldig.',
            nn: 'Nøkkelen førespurnaden vart send med, er ugyldig.',
            en: 'The key the request was sent with is invalid.',
        },
    },
    sentWithOtherValues: {
        kind: 'DUPLICATE',
        text: {
            nb: 'Denne forespørselen er alt sendt, med andre verdier.',
            nn: 'Denne førespurnaden er alt send, med andre verdiar.',
            en: 'This request has already been sent, with other values.',
        },
    },
    outsideTransaction: {
        kind: 'SERVER ERROR',
        text: ({ operation }: { operation: string }) => ({
            nb: `${operation} is guarded against retries outside a transaction.`,
        }),
    },
    cannotBeKept: {
        kind: 'SERVER ERROR',
        text: ({ operation }: { operation: string }) => ({
            nb: `${operation} gave what cannot be kept against a retry.`,
        }),
    },
    readsBackOtherwise: {
        kind: 'SERVER ERROR',
        text: ({ operation }: { operation: string }) => ({
            nb: `${operation} kept what does not read back as it gave.`,
        }),
    },
})
