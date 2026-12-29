'use client'

import Bulshit from './Bulshit'
import { BulshitPaging } from '@/contexts/paging/BulshitPaging'
import { Paging } from '@/components/Paging/Paging'
import type { ReactNode } from 'react'

export type PropTypes = {
    serverRendered?: ReactNode,
}

export default function BulshitList({ serverRendered }: PropTypes) {
    return <>
        {serverRendered} {/* Rendered on server homefully in the right way*/}
        <Paging.EndlessScroll
            paging={BulshitPaging}
            emptyText="Ingen bulshit ennå."
            renderer={(quote, i) => <Bulshit key={i} quote={quote} />}
        />
    </>
}
