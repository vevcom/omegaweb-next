import type { Texts } from '@/lib/languages'

export const texts = {
    decidedHere: {
        nb: 'Rom og medlemmer bestemmes her. Endringer er på plass i chatten innen et halvt minutt.',
        nn: 'Rom og medlemmer blir bestemte her. Endringar er på plass i chatten innan eit halvt minutt.',
        en: 'Rooms and members are decided here. Changes are in place in the chat within half a minute.',
    },
    spaceIsBeingCreated: {
        nb: 'Chatområdet opprettes nå.',
        nn: 'Chatområdet blir oppretta no.',
        en: 'The chat space is being created now.',
    },
    deleteSpace: { nb: 'Slett chatområdet', nn: 'Slett chatområdet', en: 'Delete the chat space' },

    name: { nb: 'Navn', nn: 'Namn', en: 'Name' },
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },
    add: { nb: 'Legg til', nn: 'Legg til', en: 'Add' },
    remove: { nb: 'Fjern', nn: 'Fjern', en: 'Remove' },
    delete: { nb: 'Slett', nn: 'Slett', en: 'Delete' },

    rooms: { nb: 'Rom', nn: 'Rom', en: 'Rooms' },
    noRooms: { nb: 'Chatområdet har ingen rom.', nn: 'Chatområdet har ingen rom.', en: 'The chat space has no rooms.' },
    private: { nb: 'Privat', nn: 'Privat', en: 'Private' },
    isPrivate: {
        nb: 'Privat, bare for dem som legges til',
        nn: 'Privat, berre for dei som blir lagde til',
        en: 'Private, only for those who are added',
    },
    beingCreated: { nb: 'Opprettes', nn: 'Blir oppretta', en: 'Being created' },
    newRoom: { nb: 'Nytt rom', nn: 'Nytt rom', en: 'New room' },
    create: { nb: 'Opprett', nn: 'Opprett', en: 'Create' },
    nobodyInRoom: {
        nb: 'Ingen er lagt til i rommet.',
        nn: 'Ingen er lagde til i rommet.',
        en: 'Nobody has been added to the room.',
    },
    memberOfSpace: { nb: 'Medlem av chatområdet', nn: 'Medlem av chatområdet', en: 'Member of the chat space' },

    members: { nb: 'Medlemmer', nn: 'Medlemmer', en: 'Members' },
    member: { nb: 'Medlem', nn: 'Medlem', en: 'Member' },
    newMembers: { nb: 'Nye medlemmer', nn: 'Nye medlemmer', en: 'New members' },
    addMembers: { nb: 'Legg til medlemmer', nn: 'Legg til medlemmer', en: 'Add members' },
    addUsers: (count: number) => ({
        nb: `Legg til ${count} bruker(e)`,
        nn: `Legg til ${count} ${count === 1 ? 'brukar' : 'brukarar'}`,
        en: `Add ${count} ${count === 1 ? 'user' : 'users'}`,
    }),
    signedInOnly: {
        nb: 'Bare de som har logget inn på chatten kan legges til.',
        nn: 'Berre dei som har logga inn på chatten, kan leggjast til.',
        en: 'Only those who have signed in to the chat can be added.',
    },
    noMembers: {
        nb: 'Chatområdet har ingen medlemmer.',
        nn: 'Chatområdet har ingen medlemmer.',
        en: 'The chat space has no members.',
    },
    waitingForAccount: { nb: 'Venter på chatkonto', nn: 'Ventar på chatkonto', en: 'Waiting for a chat account' },
} satisfies Texts
