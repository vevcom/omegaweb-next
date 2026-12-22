/** The authorizer data of a group type's member management, whose authorizers all take the same data of the group. */
export function groupMembersAuthorizerData<Data>(group: Data) {
    return {
        addMembers: group,
        removeMembers: group,
        setMemberAdmin: group,
        setMemberTitle: group,
        destroyMembership: group,
    }
}
