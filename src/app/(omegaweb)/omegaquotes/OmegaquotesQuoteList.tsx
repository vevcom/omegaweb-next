'use client'

import OmegaquoteQuote from './OmegaquotesQuote'
import { OmegaquotePaging } from '@/contexts/paging/OmegaquotesPaging'
import EndlessScroll from '@/components/PagingWrappers/EndlessScroll'
import React, { useContext } from 'react'

export type PropTypes = {
    serverRendered?: React.ReactNode,
}

export default function OmegaquoteList({ serverRendered }: PropTypes) {
    const context = useContext(OmegaquotePaging.Context)

    //This component must be rendered inside the Paging.Provider of OmegaquotePaging
    if (!context) throw new Error('Ingen kontekst')

    return <>
        {serverRendered} {/* Rendered on server homefully in the right way*/}
        <EndlessScroll
            pagingContext={OmegaquotePaging.Context}
            renderer={(quote, i) => <OmegaquoteQuote key={i} quote={quote}/>}
        />
    </>
}
