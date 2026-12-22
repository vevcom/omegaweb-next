'use client'

import OmegaIdReader from '@/components/OmegaId/Reader/OmegaIdReader'
import UserList from '@/components/User/UserList/UserList'
import { CreateAdmissionTrialSubmitter } from '@/components/Admission/AdmissionSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { admissionClientCapabilities } from '@/capabilities/admission/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { userClientCapabilities } from '@/capabilities/users/clientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import useAllowed from '@/hooks/capabilities/useAllowed'
import type { Admission } from '@/prisma-generated-pn-types'


export default function RegisterAdmissiontrial({
    admission,
    registrarId,
    omegaIdPublicKey,
}: {
    admission: Admission,
    /** The user registering, or undefined for a visitor. */
    registrarId: number | undefined,
    omegaIdPublicKey: string,
}) {
    const allowed = useAllowed({ searchUsers: ClientCapabilities.under(userClientCapabilities, 'readPage') })
    const createTrial = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(admissionClientCapabilities, 'createTrial'),
        { authorizerData: { callerId: registrarId } },
    ))
    return <div>
        <h4>Registrer med QR-kode</h4>
        {createTrial.authorized && registrarId !== undefined && (
            <OmegaIdReader
                publicKey={omegaIdPublicKey}
                successCallback={async (userId) => {
                    const results = await createTrial.run({
                        params: { admission, registeredById: registrarId },
                        data: { userId },
                    })

                    let msg = results.success ?
                        `${results.data.user.firstname} ${results.data.user.lastname} er registrert` :
                        'Kunne ikke registrere bruker grunnet en ukjent feil.'

                    if (!results.success && results.error) {
                        msg = results.error
                            .map(e => e.message)
                            .reduce((acc, val) => `${acc}\n${val}`, '')
                    }

                    return {
                        success: results.success,
                        text: msg,
                    }
                }}
            />
        )}

        <h4>Søk opp soellen</h4>
        {allowed.searchUsers.authorized ? <>
            <p className="text-base-content/80">
                Kun en soelle kan ta opptaksprøver. Filtrer på medlemskap for å finne dem.
            </p>
            {/* A button per row rather than a box to type an id into: who is being registered is then
                something that was looked up and read back, not something that was remembered. */}
            <UserList
                onRowClick={null}
                displayForUser={user => registrarId !== undefined && (
                    <Form.Form
                        submitter={Submitter.bind(CreateAdmissionTrialSubmitter, {
                            params: { admission, registeredById: registrarId },
                            authorizerData: { callerId: registrarId },
                        })}
                        className="m-0 p-0 text-[0.8rem]"
                        defaultValues={{ userId: user.id }}
                        submitText="Registrer"
                        submitColor="neutral"
                        refreshOnSuccess
                    />
                )}
            />
        </> : (
            <p className="text-base-content/80">
                Du mangler tilgangen «Les bruker», og kan derfor ikke søke opp soellen.
                Registrer med Omega-ID i stedet.
            </p>
        )}
    </div>
}
