import type { NextRequest } from 'next/server'

/** The handler gets a Request by type and a NextRequest in fact, as every route does. */
export const asNextRequest = (request: Request) => request as NextRequest
