import { Require } from '@/auth/authorizer/Require'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { userPrivateSelection } from '@/services/users/constants'
import { afterAll, beforeAll, describe, expect, test } from '@jest/globals'
import type { SessionMaybeUser } from '@/auth/session/Session'

let user: SessionMaybeUser
let userId: number
const visitor = Session.empty()
const apiKey = Session.fromJsObject({ user: null, permissions: [], memberships: [], apiKeyId: 7 })
const companyUser = Session.fromJsObject({
    user: null,
    companyUser: { id: 3, email: 'a@b.no', firstname: 'A', lastname: 'B', company: { id: 1, name: 'C' }, admin: false },
    permissions: [],
    memberships: [],
})

beforeAll(async () => {
    const created = await prisma.user.create({
        data: {
            username: 'caller',
            email: 'caller@omega.ntnu.no',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
    user = Session.fromJsObject({ user: created, permissions: [], memberships: [] })
    userId = created.id
})

afterAll(async () => {
    await prisma.user.deleteMany({ where: { username: 'caller' } })
})

describe('the id an operation is told it is called by', () => {
    test('callerId passes only a logged-in user giving their own id', () => {
        const passes = (session: SessionMaybeUser, callerId: number | undefined) => (
            Require.callerId().data({ callerId }).auth(session).authorized
        )

        expect([passes(user, userId), passes(user, userId + 1), passes(user, undefined)]).toEqual([true, false, false])
        expect([passes(visitor, undefined), passes(apiKey, undefined), passes(companyUser, undefined)])
            .toEqual([false, false, false])
    })

    test('callerId alone in a branch lets no visitor through', () => {
        const authorizer = Require.permission('EVENT_ADMIN').or().callerId()

        expect(authorizer.data({ callerId: undefined }).auth(visitor).authorized).toBe(false)
    })

    test('callerIdOrNone passes a user giving their own id, and a session without one giving none', () => {
        const passes = (session: SessionMaybeUser, callerId: number | undefined) => (
            Require.callerIdOrNone().data({ callerId }).auth(session).authorized
        )

        expect([passes(user, userId), passes(user, userId + 1), passes(user, undefined)]).toEqual([true, false, false])
        expect([passes(visitor, undefined), passes(apiKey, undefined), passes(visitor, userId)]).toEqual([true, true, false])
    })

    test('callerCompanyUserIdOrNone passes a company user giving their own id, and any other session giving none', () => {
        const passes = (session: SessionMaybeUser, callerCompanyUserId: number | undefined) => (
            Require.callerCompanyUserIdOrNone().data({ callerCompanyUserId }).auth(session).authorized
        )

        expect([passes(companyUser, 3), passes(companyUser, 4), passes(companyUser, undefined)])
            .toEqual([true, false, false])
        expect([passes(user, undefined), passes(visitor, undefined), passes(user, 3)]).toEqual([true, true, false])
    })
})
