# Send et varsel

Et varsel går til alle som abonnerer på en kanal, på e-post eller som push-varsel, slik hver av dem
[har valgt](../../profilen/varsler.md).

Varselet kan gå til svært mange, og det kan ikke trekkes tilbake. Nettsiden spør ikke om du er sikker. Les gjennom før
du trykker.

1. Velg **Administrasjon** i menyen, og så **Send varsel**.
2. Velg **Varslingskanal**. Bare de som abonnerer på den, får varselet.
3. Velg hvem av dem det skal gå til, under **Mottakere**: **Alle abonnenter**, eller **Bestemte grupper**. Linja øverst
   i ruta sier hvem det blir.
4. Skriv **Tittel** og **Melding**.
5. Skriv **Lenke (valgfri)** om varselet skal lede til en side, for eksempel `/events`.
6. Les gjennom alt, og trykk **Send varsel**.

Når det gikk bra, står det «Varslingen er lagt til i køen. Det kan ta ganske lang tid før alle får varselet.» Ikke
send på nytt fordi det drøyer.

## Bruk navnet til mottakeren

Skriv `%n` der fornavnet skal stå, `%N` for hele navnet og `%u` for brukernavnet. Hver mottaker får sitt eget.

## Hvis det ikke virker

- «Det finnes ingen kanaler å sende varsler i. Lag en under varslingskanaler.»: [lag en kanal](varslingskanaler.md).
- «Hvert krav til mottakerne må ha minst én gruppe»: velg en gruppe, eller velg **Alle abonnenter**.
- «String must contain at least 2 character(s)»: tittelen er for kort.
- «String must contain at least 10 character(s)»: meldingen er for kort.
- «Lenken må være en sti på nettsiden, som /events»: skriv bare det som står etter domenet, og begynn med `/`.
- Noen fikk det ikke: de abonnerer ikke på kanalen, eller har slått den av.
