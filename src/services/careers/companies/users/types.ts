import type {
    companyUserFoundSelection,
    companyUserOfSessionSelection,
    companyUserSelection,
    companyUserWithCompanySelection,
} from './constants'
import type { Prisma } from '@/prisma-generated-pn-types'

export type CompanyUserFiltered = Prisma.CompanyUserGetPayload<{ select: typeof companyUserSelection }>

export type CompanyUserWithCompany = Prisma.CompanyUserGetPayload<{ select: typeof companyUserWithCompanySelection }>

export type CompanyUserFound = Prisma.CompanyUserGetPayload<{ select: typeof companyUserFoundSelection }>

export type CompanyUserOfSession = Prisma.CompanyUserGetPayload<{ select: typeof companyUserOfSessionSelection }>
