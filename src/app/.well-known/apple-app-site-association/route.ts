import { associationResponse } from '@/app/.well-known/associationResponse'
import { appleAppSiteAssociation } from '@/lib/sites/appAssociation'
import type { NextRequest } from 'next/server'

export const GET = (request: NextRequest) => associationResponse(request, appleAppSiteAssociation)
