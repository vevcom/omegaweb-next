# Sett priser på hytta

Prisene hører til en prisperiode, som gjelder fra en startdato og til neste periode begynner. Sett dem før du
[åpner dagene for booking](apne-hytta.md). Etterpå kan de ikke endres.

## Lag en prisperiode

1. Velg **Administrasjon** i menyen, og så **Perioder**.
2. Trykk **Ny prisperiode**.
3. Velg **Startdato**. Den må være etter den siste dagen som er åpnet for booking.
4. La det stå kryss ved **Kopier tidligere priser** om de gamle prisene skal gjelde videre.
5. Trykk **Lag ny prisperiode**.

**Startdato** kan du rette med **Endre** ved perioden, helt til den er åpnet for booking.

Skal prisene være som før, er du ferdig. Skal bare noen av dem endres, tar du bort krysset og legger inn alle på nytt,
for en pris kan ikke rettes når den er lagt inn.

## Legg inn en pris

1. Velg **Produkter** under **Administrasjon**. Produktene er hele hytta og sengene.
2. Trykk på produktet, og så **Ny**.
3. Skriv **Beskrivelse** på høyst 20 tegn, og **Pris** for ett døgn. Det står 100 der fra før.
4. Skriv i **Cron-intervall for gyldighet** hvilke dager prisen gjelder. Se under.
5. For hele hytta skriver du **Medlemsandel**: hvor mange prosent av gjestene som minst må være medlem i Omega. Med 0
   gjelder prisen for alle.
6. Velg **Prisperiode**, og trykk **Legg til pris**.

Vinduet blir stående åpent, så du kan legge inn flere. Lukk det med krysset, og last siden på nytt for å se dem i
lista.

Passer flere priser på samme dag, betaler gjesten den laveste.

Hvert produkt må ha minst én pris som gjelder for alle, for hver dag som kan bookes. Mangler én type seng pris for en
dag, kan ingen senger bookes den dagen. Gå gjennom alle produktene før du åpner dagene, for etterpå kan du ikke legge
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

Er perioden ikke åpnet for booking ennå, trykker du **Slett** ved den under **Perioder**, og lager den på nytt. Alle
prisene i perioden slettes.

## Legg inn en ny type seng

Snakk med Vevcom før du lager en ny type seng.

1. Trykk **Ny** på siden **Produkter**.
2. Skriv **Produktnavn** og **Antall på hytta**. Antallet står på 1 fra før, så husk å rette det.
3. Sjekk navnet og antallet. Produktet kan ikke endres eller slettes etterpå.
4. Trykk **Opprett nytt produkt**. Vinduet blir stående åpent.

Legg så inn prisene som over.

## Hvis det ikke virker

- «Det er ingen prisperioder som ikke er sluppet enda. Lag en ny prisperiode før du oppdaterer prisene.»: lag en
  prisperiode først.
- «Kan ikke sette en prisperiode til å være gyldig når datoene allerede er sluppet.»: velg en senere **Startdato**.
- «Kan ikke sette en prisperiode til å være gyldig før en annen periode.»: den nye må starte etter alle de andre.
- «Startdato må fylles ut»: velg en dato.
- «Cron-uttrykket er ugyldig. Det må ha tre deler.»: skriv tre deler med mellomrom mellom.
- «Cron-uttrykket er ugyldig. Intervallet må være stigende.»: skriv det minste tallet først, som `6-8`.
- «The cron expression is invalid. Can only contain numbers, *, - and /»: bruk bare tall, komma, `*`, `-` og `/`.
- «Required»: et tallfelt er tomt. Fyll ut **Pris**, **Medlemsandel** eller **Antall på hytta**.
- Gjestene får en side der det står «Feil», med knappen **Prøv igjen**, når de har valgt dager: et av produktene mangler
  en pris for en av dagene. Er dagene alt åpnet, må du snakke med Vevcom.
