import { NextResponse } from 'next/server'

/** For an answer that is for the one who asked, such as tokens and claims, RFC 6749 section 5.1. */
export const NO_STORE = { 'Cache-Control': 'no-store', Pragma: 'no-cache' }

/** A result as JSON with the headers given. */
export const jsonWith = (headers: Record<string, string>) => (result: unknown) => NextResponse.json(result, { headers })
