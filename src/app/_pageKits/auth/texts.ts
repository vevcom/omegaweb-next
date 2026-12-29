import type { Texts } from '@/lib/languages'

export const texts = {
    or: { nb: 'eller', nn: 'eller', en: 'or' },
    oops: { nb: 'Ops', nn: 'Ops', en: 'Oops' },
    continue: { nb: 'Fortsett', nn: 'Hald fram', en: 'Continue' },
    logIn: { nb: 'Logg inn', nn: 'Logg inn', en: 'Sign in' },
    logOut: { nb: 'Logg ut', nn: 'Logg ut', en: 'Sign out' },
    resetPassword: { nb: 'Nullstill passord', nn: 'Nullstill passord', en: 'Reset password' },
    changePassword: { nb: 'Endre passord', nn: 'Endre passord', en: 'Change password' },
    confirmEmail: { nb: 'Bekreft e-post', nn: 'Stadfest e-post', en: 'Confirm email' },

    username: { nb: 'Brukernavn', nn: 'Brukarnamn', en: 'Username' },
    logInWithFeide: { nb: 'Logg inn med Feide', nn: 'Logg inn med Feide', en: 'Sign in with Feide' },
    forgotPasswordQuestion: { nb: 'Glemt passord?', nn: 'Gløymt passordet?', en: 'Forgotten your password?' },
    firstTime: {
        nb: 'Er det første gang du logger inn? Da er det bare å logge inn med Feide for å lage en bruker.',
        nn: 'Er det første gong du loggar inn? Då er det berre å logge inn med Feide for å lage ein brukar.',
        en: 'Is this your first time signing in? Just sign in with Feide to create a user.',
    },
    alreadyLoggedInAs: (name: string) => ({
        nb: `Du er allerede logget inn som ${name}.`,
        nn: `Du er allereie logga inn som ${name}.`,
        en: `You are already signed in as ${name}.`,
    }),
    wrongCredentials: {
        nb: 'Feil brukernavn eller passord :(',
        nn: 'Feil brukarnamn eller passord :(',
        en: 'Wrong username or password :(',
    },
    feideEmailInUse: {
        nb: 'Feide-kontoen kan ikke kobles automatisk til brukeren med samme e-postadresse. ' +
            'Logg inn med brukernavn og passord, eller ta kontakt med en administrator.',
        nn: 'Feide-kontoen kan ikkje koplast automatisk til brukaren med same e-postadresse. ' +
            'Logg inn med brukarnamn og passord, eller ta kontakt med ein administrator.',
        en: 'The Feide account cannot be linked automatically to the user with the same email address. ' +
            'Sign in with your username and password, or contact an administrator.',
    },
    userArchived: {
        nb: 'Brukeren er arkivert. Ta kontakt med en administrator dersom dette er feil.',
        nn: 'Brukaren er arkivert. Ta kontakt med ein administrator dersom dette er feil.',
        en: 'The user is archived. Contact an administrator if this is wrong.',
    },
    somethingWentWrong: {
        nb: 'Noe gikk galt. Prøv igjen.',
        nn: 'Noko gjekk gale. Prøv igjen.',
        en: 'Something went wrong. Try again.',
    },

    loggingOut: { nb: 'Logger ut...', nn: 'Loggar ut...', en: 'Signing out...' },
    tryLoggingOutAgain: { nb: 'Prøv å logge ut igjen', nn: 'Prøv å logge ut igjen', en: 'Try signing out again' },

    registration: { nb: 'Registrering', nn: 'Registrering', en: 'Registration' },
    welcomeTo: (siteName: string) => ({
        nb: `Velkommen til ${siteName}!`,
        nn: `Velkomen til ${siteName}!`,
        en: `Welcome to ${siteName}!`,
    }),
    createNewUser: { nb: 'A: Opprett ny bruker', nn: 'A: Opprett ny brukar', en: 'A: Create a new user' },
    setEmail: { nb: 'Sett e-posten din', nn: 'Set e-posten din', en: 'Set your email' },
    linkExistingUser: {
        nb: 'B: Koble til eksisterende bruker',
        nn: 'B: Kople til ein eksisterande brukar',
        en: 'B: Link to an existing user',
    },
    foundYourUser: { nb: 'Vi fant brukeren din!', nn: 'Vi fann brukaren din!', en: 'We found your user!' },
    feideLinkedToOldUser: (feideEmail: string) => ({
        nb: `Feide-innloggingen din (${feideEmail}) er koblet til den eksisterende brukeren din fra gamle Omegaveven,`,
        nn: `Feide-innlogginga di (${feideEmail}) er kopla til den eksisterande brukaren din frå gamle Omegaveven,`,
        en: `Your Feide login (${feideEmail}) is linked to your existing user from the old Omegaveven,`,
    }),
    sinceEmailMatched: {
        nb: ', fordi e-posten stemte',
        nn: ', fordi e-posten stemde',
        en: ', because the email matched',
    },
    everythingComesAlong: {
        nb: 'Alt som hørte til den gamle brukeren din følger med.',
        nn: 'Alt som høyrde til den gamle brukaren din, følgjer med.',
        en: 'Everything that belonged to your old user comes along.',
    },
    notYou: {
        nb: 'Er ikke dette deg? Logg ut og ta kontakt med VevCom før du fortsetter.',
        nn: 'Er ikkje dette deg? Logg ut og ta kontakt med VevCom før du held fram.',
        en: 'Is this not you? Sign out and contact VevCom before you continue.',
    },
    foundNoOldUser: (feideEmail: string) => ({
        nb: `Vi fant ingen bruker fra gamle Omegaveven med Feide-e-posten din (${feideEmail}). ` +
            'Hadde du bruker der, var den trolig registrert med en annen e-post. Du har to valg:',
        nn: `Vi fann ingen brukar frå gamle Omegaveven med Feide-e-posten din (${feideEmail}). ` +
            'Hadde du brukar der, var han truleg registrert med ein annan e-post. Du har to val:',
        en: `We found no user from the old Omegaveven with your Feide email (${feideEmail}). ` +
            'If you had a user there, it was probably registered with another email. You have two choices:',
    }),
    chooseIfNeverHadUser: {
        nb: 'Velg dette hvis du aldri hadde bruker på gamle Omegaveven.',
        nn: 'Vel dette om du aldri hadde brukar på gamle Omegaveven.',
        en: 'Choose this if you never had a user on the old Omegaveven.',
    },
    whichEmail: {
        nb: 'Skriv inn e-posten du vil bruke. Du kan bruke NTNU-e-posten din, ' +
            'men vær oppmerksom på at du mister tilgangen til den når du er ferdig med å studere.',
        nn: 'Skriv inn e-posten du vil bruke. Du kan bruke NTNU-e-posten din, ' +
            'men ver merksam på at du mistar tilgangen til han når du er ferdig med å studere.',
        en: 'Enter the email you want to use. You can use your NTNU email, ' +
            'but be aware that you lose access to it when you finish your studies.',
    },
    feideEmailAlreadyConfirmed: (feideEmail: string) => ({
        nb: `Feide-e-posten din (${feideEmail}) er allerede bekreftet. Beholder du den, trenger du ikke å bekrefte noe. ` +
            'Velger du en annen e-post, sender vi en bekreftelseslenke dit.',
        nn: `Feide-e-posten din (${feideEmail}) er allereie stadfesta. Beheld du han, treng du ikkje å stadfeste noko. ` +
            'Vel du ein annan e-post, sender vi ei stadfestingslenkje dit.',
        en: `Your Feide email (${feideEmail}) is already confirmed. If you keep it, you do not need to confirm anything. ` +
            'If you choose another email, we send a confirmation link to it.',
    }),
    confirmationWillBeSent: {
        nb: 'Vi sender en bekreftelseslenke til e-posten du velger.',
        nn: 'Vi sender ei stadfestingslenkje til e-posten du vel.',
        en: 'We send a confirmation link to the email you choose.',
    },
    saveEmail: { nb: 'Lagre e-post', nn: 'Lagre e-post', en: 'Save email' },
    confirmationSentTo: (email: string) => ({
        nb: `For å bekrefte at dette er din e-post har vi sendt en e-post til ${email}. ` +
            'Følg instruksjonene i e-posten for å fullføre registreringen.',
        nn: `For å stadfeste at dette er din e-post, har vi sendt ein e-post til ${email}. ` +
            'Følg instruksjonane i e-posten for å fullføre registreringa.',
        en: `To confirm that this is your email, we have sent an email to ${email}. ` +
            'Follow the instructions in it to complete the registration.',
    }),

    completeRegistration: { nb: 'Fullfør registrering', nn: 'Fullfør registreringa', en: 'Complete registration' },
    extraUserInformation: {
        nb: 'Ekstra brukerinformasjon',
        nn: 'Ekstra brukarinformasjon',
        en: 'Additional user information',
    },
    allergies: { nb: 'Allergier / diett', nn: 'Allergiar / diett', en: 'Allergies / diet' },
    repeatPassword: { nb: 'Gjenta passord', nn: 'Gjenta passord', en: 'Repeat password' },
    sex: { nb: 'Kjønn', nn: 'Kjønn', en: 'Gender' },
    imageConsent: {
        nb: 'Jeg samtykker til å bli tatt bilde av',
        nn: 'Eg samtykkjer til at det blir teke bilete av meg',
        en: 'I consent to being photographed',
    },
    iAccept: { nb: 'Jeg godtar', nn: 'Eg godtek', en: 'I accept' },
    terms: {
        nb: 'vilkårene og personvernerklæringen',
        nn: 'vilkåra og personvernerklæringa',
        en: 'the terms and the privacy policy',
    },

    emailConfirmed: {
        nb: 'E-postadressen er bekreftet.',
        nn: 'E-postadressa er stadfesta.',
        en: 'The email address is confirmed.',
    },
    loggedInAsSomeoneElse: {
        nb: 'Ops, du er visst logget inn som noen andre. Det kan skape litt problemer.',
        nn: 'Ops, du er visst logga inn som nokon andre. Det kan skape litt problem.',
        en: 'Oops, you seem to be signed in as someone else. That can cause some trouble.',
    },

    linkOldUser: { nb: 'Koble til gammel bruker', nn: 'Kople til gammal brukar', en: 'Link to an old user' },
    linkOldUserExplanation: {
        nb: 'Hadde du bruker på gamle Omegaveven? Skriv inn det gamle brukernavnet ditt eller e-postadressen som var ' +
            'registrert på brukeren, så sender vi en bekreftelseslenke dit. Når du har bekreftet, blir denne ' +
            'Feide-innloggingen koblet til den gamle brukeren din.',
        nn: 'Hadde du brukar på gamle Omegaveven? Skriv inn det gamle brukarnamnet ditt eller e-postadressa som var ' +
            'registrert på brukaren, så sender vi ei stadfestingslenkje dit. Når du har stadfesta, blir denne ' +
            'Feide-innlogginga kopla til den gamle brukaren din.',
        en: 'Did you have a user on the old Omegaveven? Enter your old username or the email address the user was ' +
            'registered with, and we send a confirmation link to it. Once you have confirmed, this Feide login is ' +
            'linked to your old user.',
    },
    oldUsernameOrEmail: {
        nb: 'Gammelt brukernavn eller e-post',
        nn: 'Gammalt brukarnamn eller e-post',
        en: 'Old username or email',
    },
    linkEmailSentIfFound: {
        nb: 'Hvis brukeren finnes og ikke allerede er koblet til en innlogging, er det sendt en e-post til ' +
            'e-postadressen som er registrert på den, med en lenke for å bekrefte koblingen. Det kan ta noen minutter ' +
            'før den kommer fram.',
        nn: 'Om brukaren finst og ikkje allereie er kopla til ei innlogging, er det sendt ein e-post til ' +
            'e-postadressa som er registrert på han, med ei lenkje for å stadfeste koplinga. Det kan ta nokre minutt ' +
            'før e-posten kjem fram.',
        en: 'If the user exists and is not already linked to a login, an email has been sent to the address it is ' +
            'registered with, with a link to confirm the linking. It may take a few minutes to arrive.',
    },
    linkRequestInvalid: {
        nb: 'Lenken er ugyldig eller utløpt. Be om en ny kobling for å prøve igjen.',
        nn: 'Lenkja er ugyldig eller har gått ut. Be om ei ny kopling for å prøve igjen.',
        en: 'The link is invalid or has expired. Ask to link the user again to get a new one.',
    },
    confirmLinking: { nb: 'Bekreft kobling', nn: 'Stadfest kopling', en: 'Confirm linking' },
    aboutToLinkFeide: {
        nb: 'Du er i ferd med å koble Feide-innloggingen til',
        nn: 'Du er i ferd med å kople Feide-innlogginga til',
        en: 'You are about to link the Feide login of',
    },
    toYourOldUser: {
        nb: 'til den gamle brukeren din fra Omegaveven,',
        nn: 'til den gamle brukaren din frå Omegaveven,',
        en: 'to your old user from Omegaveven,',
    },
    canThenLogInAsYou: {
        nb: 'Etterpå kan denne Feide-innloggingen logge inn som deg.',
        nn: 'Etterpå kan denne Feide-innlogginga logge inn som deg.',
        en: 'After that, this Feide login can sign in as you.',
    },
    doNotConfirmIfNotYours: {
        nb: 'Er ikke dette din Feide-innlogging, skal du ikke bekrefte.',
        nn: 'Er ikkje dette di Feide-innlogging, skal du ikkje stadfeste.',
        en: 'If this is not your Feide login, do not confirm.',
    },
    temporaryUserDeleted: {
        nb: 'Den midlertidige brukeren som ble opprettet ved Feide-innloggingen blir slettet, ' +
            'og du må logge inn med Feide på nytt etterpå.',
        nn: 'Den mellombelse brukaren som vart oppretta ved Feide-innlogginga, blir sletta, ' +
            'og du må logge inn med Feide på nytt etterpå.',
        en: 'The temporary user that was created by the Feide login is deleted, ' +
            'and you must sign in with Feide again afterwards.',
    },
    linkFeideToThisUser: {
        nb: 'Koble Feide-innloggingen til denne brukeren',
        nn: 'Kople Feide-innlogginga til denne brukaren',
        en: 'Link the Feide login to this user',
    },
    userLinked: { nb: 'Brukeren er koblet!', nn: 'Brukaren er kopla!', en: 'The user is linked!' },
    logInAgainAfterLinking: {
        nb: 'Feide-innloggingen er nå koblet til den gamle brukeren din. ' +
            'Logg inn med Feide på nytt for å fortsette registreringen.',
        nn: 'Feide-innlogginga er no kopla til den gamle brukaren din. ' +
            'Logg inn med Feide på nytt for å halde fram med registreringa.',
        en: 'The Feide login is now linked to your old user. Sign in with Feide again to continue the registration.',
    },
    toLogin: { nb: 'Til innlogging', nn: 'Til innlogging', en: 'To the login' },

    resetLinkIncomplete: {
        nb: 'Lenken er ufullstendig. Be om en ny lenke for å nullstille passordet.',
        nn: 'Lenkja er ufullstendig. Be om ei ny lenkje for å nullstille passordet.',
        en: 'The link is incomplete. Ask for a new link to reset the password.',
    },
    resetLinkInvalid: {
        nb: 'Lenken er ugyldig eller utløpt. Be om en ny lenke for å nullstille passordet.',
        nn: 'Lenkja er ugyldig eller har gått ut. Be om ei ny lenkje for å nullstille passordet.',
        en: 'The link is invalid or has expired. Ask for a new link to reset the password.',
    },
} satisfies Texts
