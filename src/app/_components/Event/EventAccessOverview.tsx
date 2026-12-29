'use client'
import { eventQuotaVisibility } from './eventVisibility'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { describeVisibility } from '@/components/Visibility/describeVisibility'
import { texts as buttonTexts } from '@/components/UI/texts'
import { texts as visibilityTexts } from '@/components/Visibility/texts'
import { Session } from '@/auth/session/Session'
import useAllowed, { allowedFor } from '@/hooks/capabilities/useAllowed'
import useFlatGroups from '@/hooks/useFlatGroups'
import { creatorHoldsDraft, visibilitiesShowingEvent, withNothingPicked } from '@/services/events/auth'
import { eventClientCapabilities } from '@/capabilities/events/clientCapabilities'
import { eventRegistrationClientCapabilities } from '@/capabilities/events/registration/clientCapabilities'
import { texts as registrationTexts } from '@/services/events/registration/texts'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { useSession } from '@/auth/session/useSession'
import type { AuthResultAny } from '@/auth/authorizer/AuthResult'
import type { VariantSetup } from '@/services/events/setupDraft'
import type { EventAccess } from '@/services/events/types'
import type { VisibilityMatrix } from '@/services/visibility/types'

const noteClassName = 'm-0 text-s text-base-content/80'

const passesEveryone = (visibility: VisibilityMatrix) => visibility.requirements.length === 0
const passesNoOne = (visibility: VisibilityMatrix) => (
    visibility.requirements.some(requirement => requirement.conditions.length === 0)
)

/** Who sees the event, as its setup stands. */
export function EventSeenBy({ access }: { access: EventAccess }) {
    const pickText = usePickText()
    const groups = useFlatGroups()
    const showing = visibilitiesShowingEvent(access)
    const described = Array.from(new Set(
        showing
            .filter(visibility => !passesNoOne(visibility))
            .map(visibility => describeVisibility(visibility, groups, pickText))
    ))

    return <div className="flex flex-col gap-1">
        {showing.some(passesEveryone)
            ? <p className="m-0">{pickText(texts.seenByEveryone)}</p>
            : <ul className="m-0 pl-5">
                {described.map(who => <li key={who}>{who}</li>)}
                {creatorHoldsDraft(access) && <li>{pickText(texts.creatorOfDraft)}</li>}
                {access.companyId !== null && <li>{pickText(texts.companyUsers)}</li>}
                <li>{pickText(texts.eventAdmins)}</li>
            </ul>}
        {!access.published && <p className={noteClassName}>
            {pickText(texts.draftNotSeenYet({ company: access.companyId !== null }))}
        </p>}
    </div>
}

/** Who may register, quota by quota, as the Påmelding tab has it. */
export function EventQuotaVisibilities({ variants }: { variants: VariantSetup[] }) {
    const pickText = usePickText()
    const quotas = variants.flatMap((variant, variantIndex) => variant.quotas.map((quota, quotaIndex) => ({
        variant,
        quota,
        key: `${variantIndex}.${quotaIndex}`,
    })))

    if (quotas.length === 0) return <p className="m-0 text-base-content/80">{pickText(registrationTexts.noRegistration)}</p>
    return <>
        <ul className="m-0 pl-5">
            {quotas.map(({ variant, quota, key }) => <li key={key}>
                {quotas.length > 1 && <span className="text-base-content/80">
                    {variants.length > 1 ? `${variant.name}, ${quota.name}` : quota.name}:{' '}
                </span>}
                <eventQuotaVisibility.Description visibility={{ requirements: quota.visibilityRequirements ?? [] }} />
            </li>)}
        </ul>
        <p className={noteClassName}>{pickText(texts.changedUnderRegistration)}</p>
    </>
}

/** `whenLoggedIn` is for what a visitor who is not logged in is sent to the login for. */
function Answer({ capability, whenLoggedIn = false }: { capability: AuthResultAny, whenLoggedIn?: boolean }) {
    const pickText = usePickText()
    const no = whenLoggedIn && capability.status === 'UNAUTHENTICATED' ? texts.mustSignIn : buttonTexts.no
    return <td className={`
        px-2 py-1
        ${capability.authorized ? 'font-medium' : 'text-base-content/80'}
    `}>{pickText(capability.authorized ? buttonTexts.yes : no)}</td>
}

/**
 * What the event's setup gives a visitor who is not logged in and the one editing it, asked of the
 * authorizers that decide it on the site. So someone about to set administrators they are not among sees
 * it before saving.
 */
export function EventAccessOfSessions({ access }: { access: EventAccess }) {
    const pickText = usePickText()
    const session = useSession()
    const capabilities = (userId: number | undefined) => ({
        see: ClientCapabilities.bind(ClientCapabilities.under(eventClientCapabilities, 'read'), { authorizerData: access }),
        administer: ClientCapabilities.bind(ClientCapabilities.under(eventClientCapabilities, 'saveSetup'), {
            authorizerData: withNothingPicked(access),
        }),
        // Registering yourself, into any quota of the event.
        register: userId === undefined ? null : ClientCapabilities.bind(
            ClientCapabilities.under(eventRegistrationClientCapabilities, 'create'),
            { authorizerData: { ...access, userId, variantQuotaVisibilities: access.quotaVisibilities } },
        ),
    })
    const rows = [
        { key: 'visitor', who: texts.notSignedIn, allowed: allowedFor(Session.empty(), capabilities(undefined)) },
        {
            key: 'viewer',
            who: texts.you,
            allowed: useAllowed(capabilities(session.loading ? undefined : session.session.user?.id)),
        },
    ]
    const takesRegistration = access.quotaVisibilities.length > 0

    return <div className="overflow-x-auto">
        <table className="w-full text-left text-s">
            <thead>
                <tr>
                    <th scope="col" className="px-2 py-1">{pickText(visibilityTexts.who)}</th>
                    <th scope="col" className="px-2 py-1">{pickText(texts.sees)}</th>
                    {takesRegistration && <th scope="col" className="px-2 py-1">{pickText(texts.mayRegister)}</th>}
                    <th scope="col" className="px-2 py-1">{pickText(texts.administrates)}</th>
                </tr>
            </thead>
            <tbody>
                {rows.map(({ key, who, allowed }) => <tr key={key} className="border-t border-base-300">
                    <th scope="row" className="px-2 py-1 font-medium">{pickText(who)}</th>
                    <Answer capability={allowed.see} />
                    {takesRegistration && <Answer
                        capability={allowed.register}
                        whenLoggedIn={allowed.see.authorized}
                    />}
                    <Answer capability={allowed.administer} />
                </tr>)}
            </tbody>
        </table>
    </div>
}
