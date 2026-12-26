'use client'
import { jobAdClientCapabilities } from '@/capabilities/careers/jobAds/clientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { useEffect, useRef } from 'react'

type PropTypes = {
    jobAdId: number,
    companyId: number,
}

/**
 * Counts the job ad's page each time it is shown, also when one comes back to it. From the browser, so reading the
 * page's HTML counts nothing.
 */
export default function CountOpenedJobAd({ jobAdId, companyId }: PropTypes) {
    const counted = useRef<number | null>(null)
    const { authorized, run } = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(jobAdClientCapabilities, 'countOpened'),
        { authorizerData: { companyId } },
    ))

    useEffect(() => {
        if (!authorized || counted.current === jobAdId) return
        counted.current = jobAdId
        void run({ params: { countedId: jobAdId } })
    }, [authorized, run, jobAdId])

    return null
}
