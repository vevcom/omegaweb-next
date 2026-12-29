import type { Texts } from '@/lib/languages'

export const texts = {
    aboutUs: { nb: 'Om oss', nn: 'Om oss', en: 'About us' },
    thePeopleBehind: { nb: 'Menneskene bak', nn: 'Menneska bak', en: 'The people behind Contactor' },
    ourTeam: { nb: 'Teamet vårt', nn: 'Teamet vårt', en: 'Our team' },

    name: { nb: 'Navn', nn: 'Namn', en: 'Name' },
    title: { nb: 'Tittel', nn: 'Tittel', en: 'Title' },
    email: { nb: 'E-post', nn: 'E-post', en: 'Email' },
    optionalEmail: { nb: 'E-post (valgfri)', nn: 'E-post (valfri)', en: 'Email (optional)' },
    portrait: { nb: 'Portrett', nn: 'Portrett', en: 'Portrait' },
    direction: { nb: 'Retning', nn: 'Retning', en: 'Direction' },
    edit: (name: string) => ({ nb: `Rediger ${name}`, nn: `Rediger ${name}`, en: `Edit ${name}` }),
    save: { nb: 'Lagre', nn: 'Lagre', en: 'Save' },

    newDepartment: { nb: 'Ny avdeling', nn: 'Ny avdeling', en: 'New department' },
    addDepartment: { nb: 'Legg til avdeling', nn: 'Legg til avdeling', en: 'Add department' },
    editDepartment: { nb: 'Rediger avdeling', nn: 'Rediger avdeling', en: 'Edit department' },
    deleteDepartment: { nb: 'Slett avdeling', nn: 'Slett avdeling', en: 'Delete department' },
    moveDepartmentUp: { nb: 'Flytt avdelingen opp', nn: 'Flytt avdelinga opp', en: 'Move the department up' },
    moveDepartmentDown: { nb: 'Flytt avdelingen ned', nn: 'Flytt avdelinga ned', en: 'Move the department down' },

    newPerson: { nb: 'Ny person', nn: 'Ny person', en: 'New person' },
    addPerson: { nb: 'Legg til person', nn: 'Legg til person', en: 'Add person' },
    add: { nb: 'Legg til', nn: 'Legg til', en: 'Add' },
    editPerson: { nb: 'Rediger person', nn: 'Rediger person', en: 'Edit person' },
    removePerson: { nb: 'Fjern person', nn: 'Fjern person', en: 'Remove person' },
    movePersonBack: { nb: 'Flytt bakover', nn: 'Flytt bakover', en: 'Move back' },
    movePersonForward: { nb: 'Flytt fremover', nn: 'Flytt framover', en: 'Move forward' },
    image: { nb: 'Bilde', nn: 'Bilete', en: 'Image' },
    uploadImage: { nb: 'Last opp bilde', nn: 'Last opp bilete', en: 'Upload image' },
} satisfies Texts
