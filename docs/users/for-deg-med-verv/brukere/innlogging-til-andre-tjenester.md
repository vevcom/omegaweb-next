# La en annen tjeneste logge inn med brukerne våre

En annen nettside eller app kan la folk logge inn med brukeren de har her, så de slipper et passord til. Den som lager
tjenesten, må bruke OpenID Connect med PKCE. En tjeneste som ikke kan PKCE, kan ikke legges til.

Legg bare til tjenester du stoler på. Den som er logget inn her, blir logget inn i tjenesten uten å bli spurt først, og
tjenesten får vite det du krysser av for.

## Legg til en tjeneste

1. Velg **Administrasjon** i menyen, og så **Innlogging til andre tjenester**.
2. Trykk **Ny tjeneste**, og skriv et **Navn** og en **Klient-ID**. Klient-ID-en er navnet tjenesten bruker når den
   spør, for eksempel `klatreappen`. Den kan ikke endres etterpå.
3. Skriv adressene tjenesten tar imot innlogginger på, én på hver linje. Få dem av den som lager tjenesten. De må være
   helt like, tegn for tegn. Også en app på telefonen må ha en adresse som begynner med `https://`.
4. Kryss av for det tjenesten skal få vite: **Navn og brukernavn**, **E-postadressen** eller **Rollene den leser**.
   Kryss bare av for det den trenger.
5. Kryss av for **Gi tjenesten en hemmelighet** hvis tjenesten kjører på en server. En app på telefonen skal ikke ha en.
   Dette kan heller ikke endres etterpå.
6. Trykk **Legg til**.
7. Ta vare på hemmeligheten før du lukker. Den vises bare denne ene gangen.

Gi klient-ID-en, hemmeligheten og adressen øverst på siden til den som lager tjenesten. Send hemmeligheten på en trygg
måte, for den som har den, kan utgi seg for å være tjenesten.

## Endre en tjeneste

1. Trykk på tannhjulet til høyre for tjenesten.
2. Endre navnet, adressene eller hva tjenesten får vite, og trykk **Lagre**.

Endringen gjelder med en gang.

## Bestem hvem som får gjøre hva i tjenesten

En rolle er et ord som sier hva noen får gjøre i en tjeneste. Du gir rollen til grupper, og alle som er aktive medlemmer
av en av dem, har den. Den som lager tjenesten, bestemmer hva rollen åpner der.

1. Trykk **Ny rolle**. Skriv et **Navn** med store bokstaver, som `KLATREKODER_LESE`, og **Hva rollen gir**. Navnet kan
   ikke endres etterpå. Trykk **Lag rollen**.
2. Trykk på tannhjulet til høyre for rollen, velg en **Gruppe**, og trykk **Gi rollen**. Se på hva slags
   gruppe det er, i parentesen, for to grupper kan ha samme navn.
3. Trykk på tannhjulet til høyre for tjenesten. Kryss av for **Rollene den leser**, og trykk **Lagre**.
4. Kryss av for rollen under **Roller tjenesten leser**, og trykk **Lagre rollene**.
5. Gi navnet på rollen til den som lager tjenesten. Tjenesten må be om `roles` når folk logger inn.

Tjenesten får bare vite om rollene den leser, og aldri hvilke grupper noen er med i.

Endringer gjelder fra neste gang personen logger inn i tjenesten. Den som mister en rolle, kan ha den i tjenesten til
da.

Trykk på krysset ved navnet på en gruppe for å ta rollen fra den. Trykk **Fjern rollen** for å fjerne rollen helt. Da
mister alle den, i alle tjenestene.

## Bestem hvem som får gjøre hva på statussiden

Rollene `STATUS_READ_DETAILS` og `STATUS_WRITE_NOTICES` er våre egne. De kan ikke lages, endres eller fjernes på siden.
Den første lar noen se detaljene på statussiden, og den andre lar noen skrive meldingene der.

Du må ha tilgangen **Statusadministrator** for å velge gruppene. Alle med den tilgangen har begge rollene fra før. Har
du bare den, ser du bare rollene på siden.

1. Trykk på tannhjulet til høyre for rollen.
2. Velg en **Gruppe**, og trykk **Gi rollen**.

Med tilgangen **Innloggingsadministrator** alene ser du hvem som har rollene, og du kan la en tjeneste lese dem. Du kan
ikke velge gruppene.

## Lag en ny hemmelighet

Gjør dette når hemmeligheten er mistet, eller noen andre kan ha sett den.

1. Trykk på tannhjulet til høyre for tjenesten, og trykk **Lag ny hemmelighet**.
2. Svar **Ja**. Den gamle slutter å virke med en gang, og ingen får logget inn i tjenesten før den har fått den nye.
3. Ta vare på den nye før du lukker.

## Fjern en tjeneste

1. Trykk på tannhjulet til høyre for tjenesten, og trykk **Fjern tjenesten**.
2. Svar **Ja**.

Ingen får logget inn der med brukeren sin mer. De som er inne i tjenesten fra før, kan være det til tjenesten selv
logger dem ut.

**Våre egne tjenester** nederst på siden er bestemt av dem som utvikler nettsidene, og kan ikke endres der.

## Hvis det ikke virker

- Du ser ikke **Innlogging til andre tjenester**: du har verken tilgangen **Innloggingsadministrator** eller
  **Statusadministrator**. En som styrer tilgangene, kan [gi deg en av dem](gi-tilgang.md).
- Du ser ikke tjenestene, bare to roller: du har tilgangen **Statusadministrator**, og ikke
  **Innloggingsadministrator**.
- Du får ikke lagret en adresse: skriv hele adressen, med `https://` først og uten `#`. Bare `localhost` kan ha
  `http://`.
- En gruppe står ikke i lista når du skal gi en rolle: den har rollen fra før, eller den er pensjonert.
- En tjeneste får ikke vite om rollene: se i kolonnen **Roller** på siden. Der står det om det mangler et kryss.
- Folk får en feil når de skal logge inn i tjenesten: se at klient-ID-en og adressen er helt like hos tjenesten og her.
- Folk kommer tilbake til tjenesten, men blir ikke logget inn: tjenesten har kanskje feil hemmelighet. Lag en ny, og gi
  den til den som lager tjenesten.
