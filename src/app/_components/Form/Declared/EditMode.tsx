'use client'
import EditOverlay from '@/cms/EditOverlay'
import PopUp from '@/components/PopUp/PopUp'
import { EditModeContext } from '@/contexts/EditMode'
import { createContext, useContext, useEffect, useId } from 'react'
import type { PopUpKeyType } from '@/contexts/PopUp'
import type { Verdict } from '@/hooks/useCapability'
import type { ReactNode } from 'react'

/** The key of the pop-up of the overlay a form stands in, which the form closes on success. */
export const OverlayPopUpContext = createContext<PopUpKeyType | null>(null)

/**
 * Whether a submitter shows its form, and how. Without `editMode` it shows it while its rule passes.
 * With `editMode` it tells the edit mode context that one more thing is editable while its rule
 * passes, which shows the pencil, and shows its form only while edit mode is on too: in place, or
 * with `"overlay"` in a pop-up opened from the pencil overlay drawn over the box it stands in. In
 * place of the form it renders `fallback`.
 */
export function Presented({ verdict, editMode, fallback, children }: PresentedProps & {
    verdict: Verdict,
    children: ReactNode,
}) {
    const editing = useEditable(editMode !== undefined && verdict.authorized)

    if (!verdict.authorized || (editMode !== undefined && !editing)) return fallback
    if (editMode === 'overlay') return <Overlay>{children}</Overlay>
    return children
}

/** What a submitter is given to present itself, beside the form's own props. */
export type PresentedProps = {
    /**
     * Shows the form only in edit mode, to those its rule lets in, who are given the pencil: where the
     * submitter stands, or with `"overlay"` in a pop-up opened from the pencil overlay drawn over the
     * positioned box the submitter stands in, which closes on success.
     */
    editMode?: true | 'overlay',
    /** What renders in place of the form: when the rule refuses, and with `editMode` also while edit mode is off. */
    fallback?: ReactNode,
}

/** What an `Allowed` takes beside the rule's data: content laid out by the caller, and what renders in its place. */
export type AllowedProps = {
    fallback?: ReactNode,
    children: ReactNode,
}

/** What an `Editable` takes beside the rule's data: the content laid out by the caller is what the form would be. */
export type EditableProps = AllowedProps & {
    /** Draws the pencil overlay over the positioned box the `Editable` stands in, and the content is its pop-up's. */
    overlay?: boolean,
}

/** The `Editable` of a submitter: the content shown as its form would be with `editMode`. */
export function EditableContent({ verdict, overlay, fallback, children }: EditableProps & { verdict: Verdict }) {
    return <Presented verdict={verdict} editMode={overlay ? 'overlay' : true} fallback={fallback}>
        {children}
    </Presented>
}

/** The `Allowed` of a submitter: the content shown as its form would be with no `editMode`, and nothing registered. */
export function AllowedContent({ verdict, fallback, children }: AllowedProps & { verdict: Verdict }) {
    return <Presented verdict={verdict} fallback={fallback}>{children}</Presented>
}

/**
 * The `Allowed`s of several submitters joined into one, shown to those any of them lets in: each is the next
 * one's `fallback`, and each is given the same props. It decides no rule itself.
 */
export function anyAllowed<Props extends AllowedProps>(
    first: (props: Props) => ReactNode,
    ...rest: ((props: NoInfer<Props>) => ReactNode)[]
) {
    const gates = [first, ...rest]
    return function AnyAllowed(props: Props) {
        return gates.reduceRight<ReactNode>(
            (fallback, Gate) => <Gate {...props} fallback={fallback} />,
            props.fallback,
        )
    }
}

/** Registers with the edit mode context while `registered`, and gives whether edit mode is on. */
function useEditable(registered: boolean) {
    const context = useContext(EditModeContext)
    const key = useId()
    const add = context?.addEditableContent
    const remove = context?.removeEditableContent
    useEffect(() => {
        if (!registered || !add || !remove) return undefined
        add(key)
        return () => remove(key)
    }, [registered, key, add, remove])
    return context?.editMode === true
}

function Overlay({ children }: { children: ReactNode }) {
    const popUpKey = `EditOverlay${useId()}`
    return (
        <PopUp
            popUpKey={popUpKey}
            showButtonContent={<EditOverlay />}
            showButtonClass="
                absolute top-0 left-0 w-full h-full border-none bg-transparent rounded-[inherit] overflow-hidden
            "
        >
            <OverlayPopUpContext.Provider value={popUpKey}>{children}</OverlayPopUpContext.Provider>
        </PopUp>
    )
}
