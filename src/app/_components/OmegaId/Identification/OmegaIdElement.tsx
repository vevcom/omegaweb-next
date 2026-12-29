'use client'
import { texts } from './texts'
import { usePickText } from '#pickText'
import ActionErrorMessage from '@/components/ActionErrorMessage/ActionErrorMessage'
import { omegaIdClientCapabilities } from '@/capabilities/omegaid/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useAction from '@/hooks/capabilities/useAction'
import { readJWTPayload } from '@/jwt/jwtReadUnsecure'
import { compressOmegaId } from '@/services/omegaid/compress'
import { useSession } from '@/auth/session/useSession'
import { useQRCode } from 'next-qrcode'
import { useEffect, useState } from 'react'
import type { ActionError } from '@/services/actionTypes'

const EXPIRY_THRESHOLD = 60

export default function OmegaIdElement({ userId, token }: {
    userId: number,
    token: string,
}) {
    const pickText = usePickText()
    const [tokenState, setTokenState] = useState(token)
    const [failed, setFailed] = useState<ActionError | null>(null)

    const session = useSession()
    const generate = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(omegaIdClientCapabilities, 'generate'),
        { authorizerData: { userId } },
    ))

    const { SVG } = useQRCode()

    const JWTPayload = readJWTPayload(tokenState)

    const [expiryTime, setExpiryTime] = useState(new Date((JWTPayload.exp - EXPIRY_THRESHOLD) * 1000))

    useEffect(() => {
        const refreshToken = async () => {
            if (expiryTime < new Date()) {
                if (session.loading || !session.session.user) return
                const results = await generate.run({ params: { userId } })
                setFailed(results.success ? null : results)
                if (!results.success) return

                setTokenState(results.data)

                const pld = readJWTPayload(results.data)

                setExpiryTime(new Date((pld.exp - EXPIRY_THRESHOLD) * 1000))
            }
        }
        const interval = setInterval(() => void refreshToken(), 15 * 1000)

        return () => clearInterval(interval)
    })

    if (session.loading) return <p>{pickText(texts.loading)}</p>
    if (!session.session.user) return <p>{pickText(texts.notSignedIn)}</p>
    const user = session.session.user

    return <div className="
        max-w-[400px]
        [&>h2]:text-center [&>h2]:font-bold
        [&_h4]:text-center
    ">
        <h2>Omega-ID</h2>
        <SVG
            text={compressOmegaId(tokenState)}
        />
        <div role="alert" className="text-center">{failed && <ActionErrorMessage failed={failed} />}</div>
        <h2>{user.firstname} {user.lastname}</h2>
        <h4>{user.username}</h4>
        <h4>{user.id}</h4>
    </div>
}
