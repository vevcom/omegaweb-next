'use client'

import OmegaquoteQuote from './OmegaquotesQuote'
import { OmegaquotePaging } from '@/contexts/paging/OmegaquotesPaging'
import { Paging } from '@/components/Paging/Paging'
import type { ReactNode } from 'react'

export type PropTypes = {
    serverRendered?: ReactNode,
}

export default function OmegaquoteList({ serverRendered }: PropTypes) {
    return <>
        {serverRendered} {/* Rendered on server homefully in the right way*/}
        <Paging.EndlessScroll
            paging={OmegaquotePaging}
            emptyText="Ingen omegaquotes ennå."
            renderer={(quote, i) => <OmegaquoteQuote key={i} quote={quote}/>}
        />
    </>
}
