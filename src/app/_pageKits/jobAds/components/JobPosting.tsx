import { jobPostingOf, scriptJson } from '@/pageKits/jobAds/jobPosting'
import type { ExpandedJobAd } from '@/services/careers/jobAds/types'

export default function JobPosting({ jobAd }: { jobAd: ExpandedJobAd }) {
    const jobPosting = jobPostingOf(jobAd)
    return jobPosting && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(jobPosting) }} />
    )
}
