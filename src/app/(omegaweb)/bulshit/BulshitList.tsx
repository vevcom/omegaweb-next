'use client'

import Bulshit from './Bulshit'
import { BulshitPaging } from '@/contexts/paging/BulshitPaging'
import EndlessScroll from '@/components/PagingWrappers/EndlessScroll'
import React, { useContext } from 'react'

export type PropTypes = {
    serverRendered?: React.ReactNode,
}

export default function BulshitList({ serverRendered }: PropTypes) {
    const context = useContext(BulshitPaging.Context)

    //This component must be rendered inside the Paging.Provider of BulshitPaging
    if (!context) throw new Error('No context')

    return <>
        {serverRendered} {/* Rendered on server homefully in the right way*/}
        <EndlessScroll
            pagingContext={BulshitPaging.Context}
            renderer={(quote, i) => <Bulshit key={i} quote={quote} />}
        />
    </>
}
