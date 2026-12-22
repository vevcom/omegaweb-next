/**
 * The authorizer data of an owner's chat space, whose authorizers all take the same data. That of `destroy` is not
 * among it, since not every owner's takes data.
 */
export function chatSpaceAuthorizerData<Data>(owner: Data) {
    return {
        read: owner,
        readMembers: owner,
        readRooms: owner,
        readAddableUsers: owner,
        addMembers: owner,
        removeMembers: owner,
        createRoom: owner,
        updateRoom: owner,
        destroyRoom: owner,
        addRoomMembers: owner,
        removeRoomMembers: owner,
    }
}
