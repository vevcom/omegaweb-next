'use client'
import SiteLink from '@/components/SiteLink/SiteLink'
import useAction from '@/hooks/capabilities/useAction'
import type { cmsLinkFollowContract } from '@/cms/links/contract'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { HrefLinkProps } from '@/components/SiteLink/HrefLink'

type PropTypes = Omit<HrefLinkProps, 'onClick' | 'onAuxClick'> & {
    linkId: number
    capability: ClientCapabilities.Of<typeof cmsLinkFollowContract.follow>
}

/** A link whose owner is told of each press. The browser follows it at once, whatever becomes of the call. */
export default function FollowedCmsLink({ linkId, capability, ...props }: PropTypes) {
    const { run } = useAction(capability)
    const tell = () => void run({ params: { linkId } })

    // The browser gives a middle click as an aux click, and one with Ctrl or Cmd held as a click.
    return <SiteLink {...props} onClick={tell} onAuxClick={({ button }) => button === 1 && tell()} />
}
