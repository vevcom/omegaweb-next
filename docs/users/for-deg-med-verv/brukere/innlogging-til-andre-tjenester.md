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
4. Kryss av for det tjenesten skal få vite: **Navn og brukernavn** eller **E-postadressen**. Kryss bare av for det den
   trenger.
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

- Du ser ikke **Innlogging til andre tjenester**: du har ikke tilgangen **Innloggingsadministrator**. En som styrer
  tilgangene, kan [gi deg den](gi-tilgang.md).
- Du får ikke lagret en adresse: skriv hele adressen, med `https://` først og uten `#`. Bare `localhost` kan ha
  `http://`.
- Folk får en feil når de skal logge inn i tjenesten: se at klient-ID-en og adressen er helt like hos tjenesten og her.
- Folk kommer tilbake til tjenesten, men blir ikke logget inn: tjenesten har kanskje feil hemmelighet. Lag en ny, og gi
  den til den som lager tjenesten.
