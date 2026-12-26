import { domainContextOfRequest } from '@/app/domainContextOfRequest'
import { sitemapOfDomain } from '@/app/sitemapOfDomain'

export default async function sitemap() {
    return sitemapOfDomain(await domainContextOfRequest())
}
