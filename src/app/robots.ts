import { domainContextOfRequest } from '@/app/domainContextOfRequest'
import { robotsOfDomain } from '@/app/robotsOfDomain'

export default async function robots() {
    return robotsOfDomain(await domainContextOfRequest())
}
