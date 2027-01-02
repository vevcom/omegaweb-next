'use client'
import { jobAdClientCapabilities } from '@/capabilities/careers/jobAds/clientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { maxStatisticsPerRead } from '@/services/careers/jobAds/constants'
import { useEffect, useRef, useState } from 'react'
import type { JobAdStatistics } from '@/prisma-generated-pn-types'

/** The statistics of job ads the browser has read, and none for one who may not read them. */
export default function useJobAdStatistics(jobAds: readonly { id: number }[]): JobAdStatistics[] {
    const [statistics, setStatistics] = useState<JobAdStatistics[]>([])
    const asked = useRef(new Set<number>())
    const { authorized, run } = useAction(ClientCapabilities.under(jobAdClientCapabilities, 'readStatistics'))

    useEffect(() => {
        if (!authorized) return
        const ids = jobAds.map(jobAd => jobAd.id)
            .filter(id => !asked.current.has(id))
            .slice(0, maxStatisticsPerRead)
        if (!ids.length) return
        ids.forEach(id => asked.current.add(id))
        void run({ params: { ids } }).then(answer => {
            if (answer.success) setStatistics(before => [...before, ...answer.data])
        })
    }, [authorized, run, jobAds])

    return statistics
}
