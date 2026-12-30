'use client'
import { mailServerRoutes } from '@/pageKits/mailServer/routes'
import Checkbox from '@/components/UI/Checkbox'
import useSiteRouter from '@/hooks/useSiteRouter'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'
import type { MailServerPart } from '@/pageKits/mailServer/links'

/**
 * The switch between every alias or list the session may see and only the ones it owns. Kept in
 * the url, since the list is rendered on the server.
 */
export default function ToggleOnlyOwned({
    config,
    part,
    onlyOwned,
}: {
    config: MailServerPagesConfig,
    part: MailServerPart,
    onlyOwned: boolean,
}) {
    const { replace } = useSiteRouter()
    const page = mailServerRoutes(config).part({ part })

    return <Checkbox
        name="onlyOwned"
        label="Bare det jeg eier"
        checked={onlyOwned}
        onChange={event => replace(event.target.checked ? page.query({ onlyOwned: true }) : page)}
    />
}
