'use client'
import { texts } from './texts'
import SuspendfulError from './SuspendfulError'
import { texts as wordTexts } from '@/components/UI/texts'
import Button from '@/components/UI/Button'
import useSiteRouter from '@/hooks/useSiteRouter'
import { createActionError } from '@/services/actionError'
import { catchError } from 'next/error'
import { useTransition } from 'react'
import type { ErrorInfo } from 'next/error'
import type { ReactNode } from 'react'

/**
 * The boundary of a Suspendful, for a bug thrown while its section renders. It is built with
 * Next's catchError, which lets redirect and notFound through, as a boundary written by hand does
 * not. In production the error it is handed says nothing of what went wrong, so neither does this.
 */
export const SuspendfulBoundary = catchError(
    ({ shape }: { shape: ReactNode }, { retry }: ErrorInfo) => (
        <SuspendfulError
            shape={shape}
            failed={createActionError('UNKNOWN ERROR')}
            action={<TryAgain tryAgain={retry} />}
        />
    )
)

/** Loads the page's server components again, which is what brings back a section the server rendered as an error. */
export function SuspendfulRefresh() {
    const router = useSiteRouter()
    return <TryAgain tryAgain={() => router.refresh()} />
}

// Trying again loads every section of the page. After a service error it shows no fallback meanwhile, so the button
// says it is working. After a bug, Next's retry shows the skeleton. The button is aria-disabled while it works,
// since a disabled one would lose the focus, and one who uses the keyboard their place on the page.
function TryAgain({ tryAgain }: { tryAgain: () => void }) {
    const [pending, startTransition] = useTransition()
    return (
        <Button
            type="button"
            aria-disabled={pending}
            onClick={() => { if (!pending) startTransition(tryAgain) }}
            className="aria-disabled:bg-base-300 aria-disabled:text-base-content/80"
        >
            {pending ? texts.tryingAgain : wordTexts.tryAgain}
        </Button>
    )
}
