'use client'
import type { BoundPaging, DeclaredPaging, PagingProviderProps } from './DeclaredPaging'
import type { Carrying, Invariant, NothingUnbound, StillToBind } from '@/lib/capabilities/bound'

/**
 * `Paging.Provider`, which mounts a paging with nothing left to bind. It renders the provider the paging was declared
 * with, so no component is made at a mount.
 */
export default function MountedPaging<Data, Cursor, Details, MountInput, Unbound, AuthorizerData>(
    props: PagingProviderProps<NoInfer<Data>, NoInfer<Cursor>, number, NoInfer<Details>> & NoInfer<MountInput> & {
        paging: NothingLeftToBind<Unbound> & Carrying<unknown, Invariant<Unbound>> & (
            | DeclaredPaging<Data, Cursor, Details, MountInput, NothingUnbound>
            | BoundPaging<Data, Cursor, Details, AuthorizerData>
        ),
    },
) {
    const { paging } = props
    if ('authorizerData' in paging) {
        const { paging: { Provider }, authorizerData } = paging
        return <Provider {...props} authorizerData={authorizerData} />
    }
    return <paging.Provider {...props} />
}

/** Refuses a paging with something still to bind, and names what. */
type NothingLeftToBind<Unbound> = [keyof Unbound] extends [never] ? unknown : StillToBind<keyof Unbound, 'Paging.bind'>
