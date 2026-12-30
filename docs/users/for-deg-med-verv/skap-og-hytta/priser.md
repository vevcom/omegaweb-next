# Sett priser på hytta

Prisene hører til en prisperiode, som gjelder fra en startdato og til neste periode begynner. Sett dem før du
[åpner dagene for booking](apne-hytta.md). Etterpå kan de ikke endres.

## Lag en prisperiode

1. Velg **Administrasjon** i menyen, og så **Perioder**.
2. Trykk **Ny prisperiode**.
3. Velg **Startdato**. Den kan tidligst være den siste dagen som er åpnet for booking.
4. La det stå kryss ved **Kopier tidligere priser** om de gamle prisene skal gjelde videre.
5. Trykk **Lag ny prisperiode**.

Vinduet lukkes, og perioden står i lista. Skal prisene være som før, er du ferdig. Skal noen av dem være annerledes,
[retter du dem](#rett-en-feil) etterpå.

## Legg inn en pris

1. Velg **Produkter** under **Administrasjon**. Produktene er hele hytta og sengene.
2. Trykk på produktet, og så **Ny**.
3. Skriv **Beskrivelse**, og **Pris** for ett døgn. Prisfeltet er fylt ut fra før, så husk å rette det.
4. Skriv i **Cron-intervall for gyldighet** hvilke dager prisen gjelder. Se under.
5. For hele hytta skriver du **Medlemsandel**: hvor mange prosent av gjestene som minst må være medlem i Omega. Med 0
   gjelder prisen for alle.
6. Velg **Prisperiode**, og trykk **Legg til pris**.

Vinduet lukkes, og prisen står i lista. Trykk **Ny** igjen for å legge inn flere.

Passer flere priser på samme dag, betaler gjesten den laveste.

Hvert produkt må ha minst én pris som gjelder for alle, for hver dag som kan bookes. Mangler et produkt pris for en
dag, kan ingen booke det den dagen. Gå gjennom alle produktene før du åpner dagene, for etterpå kan du ikke legge
inn flere priser for dem.

### Hvilke dager

Feltet har tre deler med mellomrom mellom: dag i måneden, måned og ukedag. En stjerne betyr alle. Ukedagene er tall,
der 0 er søndag og 6 er lørdag.

| Skriv | Prisen gjelder |
| --- | --- |
| `* * *` | hver dag |
| `* * 5,6` | fredag og lørdag |
| `* 6-8 *` | hver dag fra juni til august |
| `24-31 12 *` | 24. til 31. desember |

## Rett en feil

Dette går bare så lenge perioden ikke er åpnet for booking.

- En pris: trykk på produktet under **Produkter**, og så på **Endre** ved prisen. Rett det som er feil, og trykk
  **Endre pris**. Skal prisen bort, trykker du på søppelbøtta ved den og svarer **Ja**.
- Startdatoen: trykk **Endre** ved perioden under **Perioder**.
- Hele perioden: trykk på søppelbøtta ved den under **Perioder**, og svar **Ja**. Alle prisene i den slettes også.

Navnet på et produkt kan du alltid rette. Trykk på tannhjulet på siden for produktet, skriv det nye under
**Produktnavn**, og trykk **Endre navn**. Det nye navnet vises på gamle bookinger også.

## Legg inn en ny type seng

Snakk med VevCom før du lager en ny type seng.

1. Trykk **Ny** på siden **Produkter**.
2. Skriv **Produktnavn** og **Antall på hytta**. Antallet er fylt ut fra før, så husk å rette det.
3. Sjekk antallet. Det kan ikke endres etterpå, og produktet kan ikke slettes.
4. Trykk **Opprett nytt produkt**.

Vinduet lukkes, og produktet står i lista. Legg så inn prisene som over.

## Hvis det ikke virker

- Gjestene får beskjeden «Det finnes ingen pris for …»: det de har valgt, mangler pris for den dagen. Er dagene alt
  åpnet, må du snakke med VevCom.
- Du ser ikke **Endre** eller søppelbøtta ved en pris: perioden er åpnet for booking, og prisen ligger fast.
