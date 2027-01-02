import { getHttpErrorCode } from '@/services/error'
import { NextResponse } from 'next/server'
import type { ApiError } from '@/api/apiHandler'

/** For an answer that is for the one who asked, such as tokens and claims, RFC 6749 section 5.1. */
export const NO_STORE = { 'Cache-Control': 'no-store', Pragma: 'no-cache' }

/** A result as JSON with the headers given. */
export const jsonWith = (headers: Record<string, string>) => (result: unknown) => NextResponse.json(result, { headers })

/** A failure as the JSON API answers it, with the headers given. */
export const errorJsonWith = (headers: Record<string, string>) => ({ errorCode, errors }: ApiError) => (
    NextResponse.json({ errorCode, errors }, { status: getHttpErrorCode(errorCode), headers })
)
