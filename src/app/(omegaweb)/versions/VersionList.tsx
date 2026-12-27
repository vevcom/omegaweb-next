'use client'
import Version from './Version'
import { VersionPaging } from '@/contexts/paging/VersionPaging'
import { Paging } from '@/components/Paging/Paging'
import type { ReactNode } from 'react'

export default function VersionList({ serverRendered }: { serverRendered: ReactNode }) {
    return <>
        {serverRendered}
        <Paging.EndlessScroll
            paging={VersionPaging}
            renderer={version => <Version key={version.version} version={version} />}
        />
    </>
}
