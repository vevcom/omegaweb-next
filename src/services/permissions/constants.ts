import { Permission } from '@/prisma-generated-pn-types'
import type { LanguageText } from '@/lib/languages'
import type { PermissionCategory, PermissionInfo } from './types'

export const permissionCategories = [
    'omega quotes',
    'ombul',
    'groups',
    'jobad',
    'diverse admin',
    'brukere',
    'bilder',
    'events',
    'notifikasjoner',
    'mail',
    'shop',
    'cabin',
    'permission',
    'applications',
    'chat',
    'public'
] as const satisfies string[]

/** What each category is called where it is shown. */
export const permissionCategoryNames = {
    'omega quotes': { nb: 'omega quotes', nn: 'Omegaquotes', en: 'Omegaquotes' },
    ombul: { nb: 'ombul', nn: 'ombul', en: 'Ombul' },
    groups: { nb: 'groups', nn: 'grupper', en: 'groups' },
    jobad: { nb: 'jobad', nn: 'jobbannonsar', en: 'job ads' },
    'diverse admin': { nb: 'diverse admin', nn: 'diverse administrasjon', en: 'other administration' },
    brukere: { nb: 'brukere', nn: 'brukarar', en: 'users' },
    bilder: { nb: 'bilder', nn: 'bilete', en: 'images' },
    events: { nb: 'events', nn: 'arrangement', en: 'events' },
    notifikasjoner: { nb: 'notifikasjoner', nn: 'varsel', en: 'notifications' },
    mail: { nb: 'mail', nn: 'e-post', en: 'email' },
    shop: { nb: 'shop', nn: 'butikk', en: 'shop' },
    cabin: { nb: 'cabin', nn: 'hytta', en: 'cabin' },
    permission: { nb: 'permission', nn: 'tilgangar', en: 'permissions' },
    applications: { nb: 'applications', nn: 'søknader', en: 'applications' },
    chat: { nb: 'chat', nn: 'chat', en: 'chat' },
    public: { nb: 'public', nn: 'offentleg', en: 'public' },
} satisfies Record<PermissionCategory, LanguageText>

export const permissionConfig = {
    OMEGAQUOTES_USE: {
        name: { nb: 'Bruke Omegaquotes', nn: 'Bruke Omegaquotes', en: 'Use Omegaquotes' },
        description: {
            nb: 'kan lese og skrive Omegaquotes',
            nn: 'kan lese og skrive Omegaquotes',
            en: 'can read and write Omegaquotes',
        },
        category: 'omega quotes',
        canBeDefault: true,
    },
    OMBUL_ADMIN: {
        name: { nb: 'Ombuladministrator', nn: 'Ombuladministrator', en: 'Ombul administrator' },
        description: {
            nb: 'kan lage, oppdatere og slette ombul',
            nn: 'kan lage, oppdatere og slette ombul',
            en: 'can create, update and delete Ombul',
        },
        category: 'ombul',
        canBeDefault: false,
    },
    OMBUL_USE: {
        name: { nb: 'Les ombul', nn: 'Les ombul', en: 'Read Ombul' },
        description: { nb: 'kan lese ombul', nn: 'kan lese ombul', en: 'can read Ombul' },
        category: 'ombul',
        canBeDefault: true,
    },
    OMEGA_MEMBERSHIP_GROUP_USE: {
        name: { nb: 'Les Omegas medlemsgrupper', nn: 'Les medlemsgruppene til Omega', en: "Read Omega's membership groups" },
        description: {
            nb: 'kan lese Omegas medlemsgrupper',
            nn: 'kan lese medlemsgruppene til Omega',
            en: "can read Omega's membership groups",
        },
        category: 'groups',
        canBeDefault: true,
    },
    OMEGA_MEMBERSHIP_GROUP_ADMIN: {
        name: {
            nb: 'Administrer Omegas medlemsgrupper',
            nn: 'Administrer medlemsgruppene til Omega',
            en: "Administer Omega's membership groups",
        },
        description: {
            nb: 'kan endre hvilken medlemsgruppe en bruker tilhører',
            nn: 'kan endre kva medlemsgruppe ein brukar høyrer til',
            en: 'can change which membership group a user belongs to',
        },
        category: 'groups',
        canBeDefault: false,
    },
    CLASS_USE: {
        name: { nb: 'Les klasser', nn: 'Les klassar', en: 'Read years' },
        description: { nb: 'kan lese klasser', nn: 'kan lese klassar', en: 'can read the years of study' },
        category: 'groups',
        canBeDefault: true,
    },
    CLASS_ADMIN: {
        name: { nb: 'Administrer klasser', nn: 'Administrer klassar', en: 'Administer years' },
        description: {
            nb: 'kan endre hvilken klasse en bruker er i og rykke opp klassene',
            nn: 'kan endre kva klasse ein brukar er i og flytte opp klassane',
            en: 'can change which year of study a user is in and move the years up',
        },
        category: 'groups',
        canBeDefault: false,
    },
    COMMITTEE_USE: {
        name: { nb: 'Les komitéer', nn: 'Les komitear', en: 'Read committees' },
        description: { nb: 'kan lese komitéer', nn: 'kan lese komitear', en: 'can read committees' },
        category: 'groups',
        canBeDefault: true,
    },
    COMMITTEE_ADMIN: {
        name: { nb: 'Administrer komitéer', nn: 'Administrer komitear', en: 'Administer committees' },
        description: {
            nb: 'kan lage, endre og slette komitéer, og administrere medlemmene i dem',
            nn: 'kan lage, endre og slette komitear, og administrere medlemmene i dei',
            en: 'can create, change and delete committees, and administer their members',
        },
        category: 'groups',
        canBeDefault: false,
    },
    INTEREST_GROUP_USE: {
        name: { nb: 'Les interessegrupper', nn: 'Les interessegrupper', en: 'Read interest groups' },
        description: { nb: 'kan lese interessegrupper', nn: 'kan lese interessegrupper', en: 'can read interest groups' },
        category: 'groups',
        canBeDefault: true,
    },
    INTEREST_GROUP_ADMIN: {
        name: { nb: 'Administrer interessegrupper', nn: 'Administrer interessegrupper', en: 'Administer interest groups' },
        description: {
            nb: 'kan administrere interessegrupper uten å være admin i gruppen, og lage nye grupper',
            nn: 'kan administrere interessegrupper utan å vere admin i gruppa, og lage nye grupper',
            en: 'can administer interest groups without being an admin of the group, and create new groups',
        },
        category: 'groups',
        canBeDefault: false,
    },
    STUDY_PROGRAMME_USE: {
        name: { nb: 'Les studieprogrammer', nn: 'Les studieprogram', en: 'Read study programmes' },
        description: { nb: 'kan lese studieprogrammer', nn: 'kan lese studieprogram', en: 'can read study programmes' },
        category: 'groups',
        canBeDefault: true,
    },
    STUDY_PROGRAMME_ADMIN: {
        name: { nb: 'Administrer studieprogrammer', nn: 'Administrer studieprogram', en: 'Administer study programmes' },
        description: {
            nb: 'kan lage, endre og slette studieprogrammer, og administrere medlemmene i dem',
            nn: 'kan lage, endre og slette studieprogram, og administrere medlemmene i dei',
            en: 'can create, change and delete study programmes, and administer their members',
        },
        category: 'groups',
        canBeDefault: false,
    },
    MANUAL_GROUP_USE: {
        name: { nb: 'Les andre grupper', nn: 'Les andre grupper', en: 'Read other groups' },
        description: { nb: 'kan lese andre grupper', nn: 'kan lese andre grupper', en: 'can read other groups' },
        category: 'groups',
        canBeDefault: true,
    },
    MANUAL_CHAT_SPACE_ADMIN: {
        name: { nb: 'Administrer chatområder', nn: 'Administrer chatområde', en: 'Administer chat spaces' },
        description: {
            nb: 'kan opprette, endre og slette chatområder som er manuelle',
            nn: 'kan opprette, endre og slette chatområde som er manuelle',
            en: 'can create, change and delete chat spaces that are manual',
        },
        category: 'chat',
        canBeDefault: false,
    },
    MANUAL_GROUP_ADMIN: {
        name: { nb: 'Administrer andre grupper', nn: 'Administrer andre grupper', en: 'Administer other groups' },
        description: {
            nb: 'kan opprette, oppdatere og slette andre grupper, og styre medlemmene deres',
            nn: 'kan opprette, oppdatere og slette andre grupper, og styre medlemmene deira',
            en: 'can create, update and delete other groups, and manage their members',
        },
        category: 'groups',
        canBeDefault: false,
    },
    JOBAD_ADMIN: {
        name: { nb: 'Jobbannonseadministrator', nn: 'Jobbannonseadministrator', en: 'Job ad administrator' },
        description: {
            nb: 'kan lage, oppdatere og slette jobbannonser',
            nn: 'kan lage, oppdatere og slette jobbannonsar',
            en: 'can create, update and delete job ads',
        },
        category: 'jobad',
        canBeDefault: false,
    },
    JOBAD_USE: {
        name: { nb: 'Les jobbannonser', nn: 'Les jobbannonsar', en: 'Read job ads' },
        description: { nb: 'kan lese jobbannonser', nn: 'kan lese jobbannonsar', en: 'can read job ads' },
        category: 'jobad',
        canBeDefault: true,
    },
    OMEGA_ORDER_ADMIN: {
        name: { nb: 'Ordenadministrator', nn: 'Ordenadministrator', en: 'Order administrator' },
        description: {
            nb: 'kan inkrementere Omegas orden',
            nn: 'kan inkrementere ordenen til Omega',
            en: 'can move Omega on to the next order',
        },
        category: 'diverse admin',
        canBeDefault: false,
    },
    OMEGA_ORDER_USE: {
        name: { nb: 'Les Omegas orden', nn: 'Les ordenen til Omega', en: "Read Omega's order" },
        description: { nb: 'kan lese Omegas orden', nn: 'kan lese ordenen til Omega', en: "can read Omega's order" },
        category: 'diverse admin',
        canBeDefault: true,
    },
    FRONTPAGE_ADMIN: {
        name: { nb: 'Forsideadministrator', nn: 'Framsideadministrator', en: 'Front page administrator' },
        description: {
            nb: 'kan administrere forsiden',
            nn: 'kan administrere framsida',
            en: 'can administer the front page',
        },
        category: 'public',
        canBeDefault: false,
    },
    NEW_STUDENT_ADMIN: {
        name: {
            nb: 'Administrer Ny student-siden',
            nn: 'Administrer Ny student-sida',
            en: 'Administer the New student page',
        },
        description: {
            nb: 'kan administrere artikkelen på Ny student-siden',
            nn: 'kan administrere artikkelen på Ny student-sida',
            en: 'can administer the article on the New student page',
        },
        category: 'public',
        canBeDefault: false,
    },
    REPORT_ADMIN: {
        name: { nb: 'Administrer varslingssiden', nn: 'Administrer varslingssida', en: 'Administer the reporting page' },
        description: {
            nb: 'kan administrere artikkelen på varslingssiden',
            nn: 'kan administrere artikkelen på varslingssida',
            en: 'can administer the article on the reporting page',
        },
        category: 'public',
        canBeDefault: false,
    },
    REVUE_ADMIN: {
        name: { nb: 'Administrer revysiden', nn: 'Administrer revysida', en: 'Administer the revue page' },
        description: {
            nb: 'kan administrere revysiden: revyene, gruppene deres og medlemmene i revyundergruppene',
            nn: 'kan administrere revysida: revyane, gruppene deira og medlemmene i revyundergruppene',
            en: 'can administer the revue page: the revues, their groups and the members of the revue subgroups',
        },
        category: 'public',
        canBeDefault: false,
    },
    USERS_ADMIN: {
        name: { nb: 'Brukeradministrator', nn: 'Brukaradministrator', en: 'User administrator' },
        description: {
            nb: 'kan lage, oppdatere og slette brukere',
            nn: 'kan lage, oppdatere og slette brukarar',
            en: 'can create, update and delete users',
        },
        category: 'brukere',
        canBeDefault: false,
    },
    USERS_USE: {
        name: { nb: 'Les bruker', nn: 'Les brukar', en: 'Read users' },
        description: { nb: 'kan lese brukere/profiler', nn: 'kan lese brukarar/profilar', en: 'can read users/profiles' },
        category: 'brukere',
        canBeDefault: false,
    },
    IMAGE_ADMIN: {
        name: { nb: 'Bildeadministrator', nn: 'Biletadministrator', en: 'Image administrator' },
        description: {
            nb: 'Kan administrere alle bilder, uavhengig av synlighet. Dette overstyrer altså alle andre regler.',
            nn: 'Kan administrere alle bilete, uavhengig av synlegheit. Dette overstyrer altså alle andre reglar.',
            en: 'Can administer all images, regardless of visibility. This overrides all other rules.',
        },
        category: 'bilder',
        canBeDefault: false,
    },
    IMAGE_CREATE: {
        name: { nb: 'Lage bildesamlinger', nn: 'Lage biletsamlingar', en: 'Create image collections' },
        description: { nb: 'kan lage bildesamlinger', nn: 'kan lage biletsamlingar', en: 'can create image collections' },
        category: 'bilder',
        canBeDefault: false,
    },
    EVENT_ADMIN: {
        name: 'Arrangementsadministrator',
        description: 'kan lage og administrere arrangementer, og gi prikker for uteblivelse',
        category: 'events',
        canBeDefault: false,
    },
    EVENT_CREATE: {
        name: { nb: 'Lage arrangementer', nn: 'Lage arrangement', en: 'Create events' },
        description: {
            nb: 'kan lage nye arrangementer, men bare administrere dem synligheten gir tilgang til',
            nn: 'kan lage nye arrangement, men berre administrere dei synlegheita gir tilgang til',
            en: 'can create new events, but only administer those the visibility gives access to',
        },
        category: 'events',
        canBeDefault: false,
    },
    NOTIFICATION_ADMIN: {
        name: { nb: 'Varslingsadministrator', nn: 'Varslingsadministrator', en: 'Notification administrator' },
        description: {
            nb: 'kan lage varslingskanaler og varsler, og administrere andres abonnementer',
            nn: 'kan lage varslingskanalar og varsel, og administrere abonnementa til andre',
            en: 'can create notification channels and notifications, and administer the subscriptions of others',
        },
        category: 'notifikasjoner',
        canBeDefault: false,
    },
    MAILSERVER_USE: {
        name: { nb: 'Se e-postserveren', nn: 'Sjå e-posttenaren', en: 'See the mail server' },
        description: {
            nb: 'kan se e-postalias, e-postlister, eksterne e-postadresser og hvor e-post havner',
            nn: 'kan sjå e-postalias, e-postlister, eksterne e-postadresser og kvar e-post hamnar',
            en: 'can see mail aliases, mailing lists, external email addresses and where email ends up',
        },
        category: 'mail',
        canBeDefault: false,
    },
    MAILSERVER_ADMIN: {
        name: { nb: 'Administrere e-postserveren', nn: 'Administrere e-posttenaren', en: 'Administer the mail server' },
        description: {
            nb: 'kan opprette, endre og slette e-postalias, e-postlister, eksterne adresser og koblingene mellom dem',
            nn: 'kan opprette, endre og slette e-postalias, e-postlister, eksterne adresser og koplingane mellom dei',
            en: 'can create, change and delete mail aliases, mailing lists, external addresses and the links between them',
        },
        category: 'mail',
        canBeDefault: false,
    },
    MAIL_ALIAS_CREATE: {
        name: { nb: 'Opprette e-postalias', nn: 'Opprette e-postalias', en: 'Create mail aliases' },
        description: {
            nb: 'kan opprette e-postalias og eie dem',
            nn: 'kan opprette e-postalias og eige dei',
            en: 'can create mail aliases and own them',
        },
        category: 'mail',
        canBeDefault: false,
    },
    MAIL_LIST_CREATE: {
        name: { nb: 'Opprette e-postlister', nn: 'Opprette e-postlister', en: 'Create mailing lists' },
        description: {
            nb: 'kan opprette e-postlister og eie dem',
            nn: 'kan opprette e-postlister og eige dei',
            en: 'can create mailing lists and own them',
        },
        category: 'mail',
        canBeDefault: false,
    },
    ADMISSION_USE: {
        name: { nb: 'Bruke opptakssystemet', nn: 'Bruke opptakssystemet', en: 'Use the admission system' },
        description: {
            nb: 'kan lage, lese og administrere opptaksprøver',
            nn: 'kan lage, lese og administrere opptaksprøver',
            en: 'can create, read and administer admission trials',
        },
        category: 'brukere',
        canBeDefault: false,
    },
    APIKEY_ADMIN: {
        name: { nb: 'API-nøkkeladministrator', nn: 'API-nøkkeladministrator', en: 'API key administrator' },
        description: { nb: 'kan administrere API-nøkler', nn: 'kan administrere API-nøklar', en: 'can administer API keys' },
        category: 'diverse admin',
        canBeDefault: false,
    },
    LOCKER_USE: {
        name: { nb: 'Bruke skap', nn: 'Bruke skap', en: 'Use lockers' },
        description: {
            nb: 'kan opprette skapreservasjoner',
            nn: 'kan opprette skapreservasjonar',
            en: 'can create locker reservations',
        },
        category: 'brukere',
        canBeDefault: true,
    },
    LOCKER_ADMIN: {
        name: { nb: 'Administrere skap', nn: 'Administrere skap', en: 'Administer lockers' },
        description: {
            nb: 'kan opprette og slette reservasjoner på vegne av andre, og opprette og slette selve skapene',
            nn: 'kan opprette og slette reservasjonar på vegner av andre, og opprette og slette sjølve skapa',
            en: 'can create and delete reservations on behalf of others, and create and delete the lockers themselves',
        },
        category: 'diverse admin',
        canBeDefault: false,
    },
    COMPANY_ADMIN: {
        name: { nb: 'Bedriftsadministrator', nn: 'Bedriftsadministrator', en: 'Company administrator' },
        description: { nb: 'kan administrere bedrifter', nn: 'kan administrere bedrifter', en: 'can administer companies' },
        category: 'brukere',
        canBeDefault: false,
    },
    CAREER_FRONTPAGE_HIGHLIGHT_ADMIN: {
        name: { nb: 'Fremhevingsadministrator', nn: 'Framhevingsadministrator', en: 'Highlight administrator' },
        description: {
            nb: 'kan velge hvilke arrangementer og jobbannonser forsiden til karrieresiden fremhever',
            nn: 'kan velje kva arrangement og jobbannonsar framsida til karrieresida framhevar',
            en: 'can choose which events and job ads the front page of the career site highlights',
        },
        category: 'jobad',
        canBeDefault: false,
    },
    COMPANY_USE: {
        name: { nb: 'Les bedrifter', nn: 'Les bedrifter', en: 'Read companies' },
        description: { nb: 'kan lese bedrifter', nn: 'kan lese bedrifter', en: 'can read companies' },
        category: 'brukere',
        canBeDefault: true,
    },
    DOTS_ADMIN: {
        name: { nb: 'Prikkadministrator', nn: 'Prikkadministrator', en: 'Dot administrator' },
        description: { nb: 'kan administrere prikker', nn: 'kan administrere prikkar', en: 'can administer dots' },
        category: 'brukere',
        canBeDefault: false,
    },
    FLAIR_ADMIN: {
        name: { nb: 'Redigere kapper', nn: 'Redigere kapper', en: 'Edit flairs' },
        description: {
            nb: 'Opprette, endre og gi kapper',
            nn: 'Opprette, endre og gi kapper',
            en: 'Create, change and give flairs',
        },
        category: 'brukere',
        canBeDefault: false,
    },
    SHOP_ADMIN: {
        name: { nb: 'Butikkadministrator', nn: 'Butikkadministrator', en: 'Shop administrator' },
        description: {
            nb: 'Kan opprette butikker, se og administrere alle butikker uansett synlighet, og administrere '
                + 'produktkatalogen',
            nn: 'Kan opprette butikkar, sjå og administrere alle butikkar uansett synlegheit, og administrere '
                + 'produktkatalogen',
            en: 'Can create shops, see and administer all shops regardless of visibility, and administer the product '
                + 'catalogue',
        },
        category: 'shop',
        canBeDefault: false,
    },
    PURCHASE_USE: {
        name: { nb: 'Gjennomfør kjøp', nn: 'Gjennomfør kjøp', en: 'Make purchases' },
        description: {
            nb: 'Kan gjennomføre et kjøp i en butikk',
            nn: 'Kan gjennomføre eit kjøp i ein butikk',
            en: 'Can make a purchase in a shop',
        },
        category: 'shop',
        canBeDefault: true,
    },
    PURCHASE_ADMIN: {
        name: { nb: 'Kan ta betalt i en butikk', nn: 'Kan ta betalt i ein butikk', en: 'Can take payment in a shop' },
        description: {
            nb: 'Kan belaste andre brukerkontoer når de handler i en butikk.',
            nn: 'Kan belaste andre brukarkontoar når dei handlar i ein butikk.',
            en: 'Can charge the accounts of other users when they buy from a shop.',
        },
        category: 'shop',
        canBeDefault: false,
    },
    LICENSE_ADMIN: {
        name: { nb: 'Lisensadministrator', nn: 'Lisensadministrator', en: 'License administrator' },
        description: {
            nb: 'kan administrere lisenser. Alle som eier et bilde kan legge til en lisens uavhengig av denne tillatelsen',
            nn: 'kan administrere lisensar. Alle som eig eit bilete, kan leggje til ein lisens uavhengig av dette løyvet',
            en: 'can administer licenses. Everyone who owns an image can add a license regardless of this permission',
        },
        category: 'diverse admin',
        canBeDefault: false,
    },
    CABIN_USE: {
        name: { nb: 'Bruke hytta', nn: 'Bruke hytta', en: 'Use the cabin' },
        description: {
            nb: 'kan booke hytta/senger og lese hyttekalender',
            nn: 'kan booke hytta/senger og lese hyttekalenderen',
            en: 'can book the cabin/beds and read the cabin calendar',
        },
        category: 'cabin',
        canBeDefault: true,
    },
    CABIN_ADMIN: {
        name: { nb: 'Hytteadministrator', nn: 'Hytteadministrator', en: 'Cabin administrator' },
        description: {
            nb: 'kan administrere hytter, hyttebookinger og hytteprodukter',
            nn: 'kan administrere hytter, hyttebookingar og hytteprodukt',
            en: 'can administer cabins, cabin bookings and cabin products',
        },
        category: 'cabin',
        canBeDefault: false,
    },
    PERMISSION_ADMIN: {
        name: { nb: 'Administrere tilganger', nn: 'Administrere tilgangar', en: 'Administer permissions' },
        description: {
            nb: 'Kan administrere tilganger til grupper og standardtilganger',
            nn: 'Kan administrere tilgangar til grupper og standardtilgangar',
            en: 'Can administer the permissions of groups and the default permissions',
        },
        category: 'permission',
        canBeDefault: false,
    },
    PERMISSION_USE: {
        name: { nb: 'Les tilganger til grupper', nn: 'Les tilgangar til grupper', en: 'Read the permissions of groups' },
        description: {
            nb: 'Kan lese tilganger til grupper',
            nn: 'Kan lese tilgangar til grupper',
            en: 'Can read the permissions of groups',
        },
        category: 'permission',
        canBeDefault: false,
    },
    APPLICATION_ADMIN: {
        name: { nb: 'Søknadsadministrator', nn: 'Søknadsadministrator', en: 'Application administrator' },
        description: {
            nb: 'Lag søknadsperioder, les søknader og administrer/moderere søknader. Komitémedlemmer kan også lese '
                + 'søknader til sin komité.',
            nn: 'Lag søknadsperiodar, les søknader og administrer/moderer søknader. Komitémedlemmer kan også lese '
                + 'søknader til komiteen sin.',
            en: 'Create application periods, read applications and administer/moderate applications. Committee '
                + 'members can also read the applications to their own committee.',
        },
        category: 'applications',
        canBeDefault: false,
    },
    APPLICATION_USE: {
        name: { nb: 'Søknadsskriver', nn: 'Søknadsskrivar', en: 'Application writer' },
        description: {
            nb: 'Kan skrive søknader til alle aktive søknadsperioder.',
            nn: 'Kan skrive søknader til alle aktive søknadsperiodar.',
            en: 'Can write applications in all active application periods.',
        },
        category: 'applications',
        canBeDefault: true,
    },
    LEDGER_ADMIN: {
        name: { nb: 'Hovedbokadministrator', nn: 'Hovudbokadministrator', en: 'Ledger administrator' },
        description: {
            nb: 'Kan opprette overføringer fra/til og endre alle kontoer.',
            nn: 'Kan opprette overføringar frå/til og endre alle kontoar.',
            en: 'Can create transfers from/to all accounts and change them.',
        },
        category: 'diverse admin',
        canBeDefault: false,
    },
    LEDGER_USE: {
        name: { nb: 'Overføre og betale', nn: 'Overføre og betale', en: 'Transfer and pay' },
        description: {
            nb: 'Tillater en bruker å utføre overføring av penger og betaling av varer og tjenester.',
            nn: 'Lèt ein brukar utføre overføring av pengar og betaling av varer og tenester.',
            en: 'Lets a user transfer money and pay for goods and services.',
        },
        category: 'diverse admin',
        canBeDefault: true,
    },
    NEWS_CREATE: {
        name: { nb: 'Lage nyhetsartikkel', nn: 'Lage nyheitsartikkel', en: 'Create news articles' },
        description: { nb: 'kan lage nyhetsartikler', nn: 'kan lage nyheitsartiklar', en: 'can create news articles' },
        category: 'public',
        canBeDefault: false,
    },
    NEWS_ADMIN: {
        name: { nb: 'Nyhetsadministrator', nn: 'Nyheitsadministrator', en: 'News administrator' },
        description: {
            nb: 'kan administrere alle nyhetsartikler uavhengig av synlighet',
            nn: 'kan administrere alle nyheitsartiklar uavhengig av synlegheit',
            en: 'can administer all news articles regardless of visibility',
        },
        category: 'public',
        canBeDefault: false,
    },
    ARTICLE_CATEGORY_ADMIN: {
        name: { nb: 'Artikkeladministrator', nn: 'Artikkeladministrator', en: 'Article administrator' },
        description: {
            nb: 'Kan lage artikkelkategorier, og lese og redigere alle kategorier og artiklene i dem uavhengig av '
                + 'synlighet.',
            nn: 'Kan lage artikkelkategoriar, og lese og redigere alle kategoriar og artiklane i dei uavhengig av '
                + 'synlegheit.',
            en: 'Can create article categories, and read and edit all categories and the articles in them regardless '
                + 'of visibility.',
        },
        category: 'public',
        canBeDefault: false,
    },
    BULSHIT_WRITE: {
        name: { nb: 'Lage bulshit', nn: 'Lage bulshit', en: 'Create Bulshit' },
        description: { nb: 'Kan sende inn bulshit', nn: 'Kan sende inn bulshit', en: 'Can submit Bulshit' },
        category: 'ombul',
        canBeDefault: true,
    },
    BULSHIT_USE: {
        name: { nb: 'Les bulshit', nn: 'Les bulshit', en: 'Read Bulshit' },
        description: { nb: 'Kan lese bulshit', nn: 'Kan lese bulshit', en: 'Can read Bulshit' },
        category: 'ombul',
        canBeDefault: true,
    },
} satisfies Record<Permission, PermissionInfo>

/**
 * The permissions that may be made default permissions, as `canBeDefault` in `permissionConfig` says.
 * A default permission is held by everyone - visitors who are not logged in too.
 */
export function permissionsAllowedAsDefault(): Permission[] {
    return Object.values(Permission).filter(permission => permissionConfig[permission].canBeDefault)
}
