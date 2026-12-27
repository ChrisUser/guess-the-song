# Audit UI/UX e animazioni: Songless (lessgames.com/songless)

> Sessione del 9 dicembre 2026, Chrome desktop (viewport ~1512×771).
> Metodo: partite reali (Top Hits perso con skip e un tentativo sbagliato; Rock perso con un tentativo in giallo; EDM vinto al 3° tentativo), screenshot ravvicinati e un logger iniettato nella pagina che registrava `animationstart`, `transitionrun` e le mutazioni DOM (`data-state`, `disabled`, nodi aggiunti) con timestamp al millisecondo. Le durate qui sotto sono lette dal CSS calcolato, non stimate a occhio.
> Obiettivo: capire cosa rende il flusso piacevole e cosa riprendere (o evitare) in **Guess the Song**.

---

## 1. TL;DR

- **Una sola schermata, zero navigazione.** Tutto avviene su un board fisso: 5 righe tentativo, barra d'ascolto segmentata, Play, ricerca + bottone d'azione. Le schermate "fine" sono modali sopra il board.
- **Il bottone d'azione cambia ruolo** secondo lo stato: `Skip` → `Submit` (quando hai scelto un brano) → `Give up` (ultimo step). Un solo punto di decisione, sempre nello stesso posto.
- **Il feedback è quasi tutto colore più un "pop" di 120–180 ms** sulla riga appena riempita. L'intensità del pop cresce con l'esito: skip/errato `scale(1.04)`, artista giusto `rotateZ(5deg)`, corretto `scale(1.1)`. È il dettaglio più riuscito e costa poche righe di CSS.
- **Animazioni brevi e funzionali** (100–500 ms). Niente coriandoli, niente transizioni di pagina. Tutto viene da Chakra UI v3 (fade, scale, slide), più pochissimi keyframe custom.
- **Punti deboli:** autocomplete senza navigazione da tastiera e senza ruoli ARIA, marker della barra che salta senza transizione, etichetta "15 seconds" che esce dalla barra, chiusura del modal con Esc che avanza al genere successivo senza avviso.

---

## 2. Stack e design token rilevati

| Voce | Valore |
|---|---|
| Framework UI | **Chakra UI v3** (attributi `data-scope` / `data-part` / `data-state`, keyframe `scale-in`, `slide-from-left-full`, `expand-height`…) su React |
| Grafici | Recharts (distribuzione dei tentativi) |
| Font titoli | `clashdisplay` (logo "Songless", etichette di durata, testo delle righe) |
| Font testo | `DM Sans` |
| Sfondo pagina | `#161819` |
| Superficie modal | `rgb(30,32,33)` ≈ `#1E2021`, radius 12px |
| Neutro "muted" (riga skip, traccia barra) | `#303436` |
| Testo | `#ECECEC` (fg), `#161819` (fg-inverted, sul giallo) |
| **Corretto** (`game-correct`) | `#55B725` (anche il colore del Play e delle CTA primarie) |
| **Artista giusto** (`game-present`) | `#DAC316` → testo **scuro** |
| **Errato** (`game-incorrect`) | `#C62121` |
| Backdrop modal | `rgba(0,0,0,0.36)` |
| Altezza riga tentativo | `clamp(2.5rem, 5vh, 3rem)`, radius `md` |
| Colonna di gioco | ~704px di larghezza, centrata |

Nota: il verde del brand coincide con il verde "corretto". Play, Submit, Share e "You Won!" condividono lo stesso colore, quindi il verde significa sempre "vai / bene".

---

## 3. Anatomia della schermata di gioco

Dall'alto verso il basso:

1. **Header.** Hamburger a sinistra (apre un drawer con gli altri giochi), logo "Songless" centrato, tre bottoni circolari a destra: `?` (How to Play), calendario (Archivio), profilo (login).
2. **Tab dei generi** in una pillola: Top Hits · Pop · Rock · Hip Hop · EDM. Ogni genere è una partita giornaliera separata.
3. **5 righe tentativo.** Vuote hanno solo il bordo (outline), piene sono riempite di colore pieno e testo centrato.
4. **Etichetta di durata + marker a triangolo** sopra la barra ("0.1 seconds", "0.5 seconds", "2 seconds", …, "15 seconds").
5. **Barra d'ascolto segmentata.** 5 segmenti di larghezza proporzionale alla durata (in px: 7 / 17 / 56 / 214 / 399 su 704). Ogni segmento ha la traccia `#303436` e un riempimento `#ECECEC`.
6. **Play** circolare verde, ~64px, al centro.
7. **Ricerca** ("Search a song", icona lente) più il **bottone d'azione** a destra (bianco/grigio chiaro).

Step di ascolto: **0,1 s → 0,5 s → 2 s → ~6–7 s → 15 s**. Il 4° valore è stimato dalla proporzione della barra: quello step l'ho saltato senza leggere l'etichetta. Su schermi stretti l'etichetta diventa compatta ("2s" invece di "2 seconds"), come risulta dal bundle JS.

---

## 4. Flusso completo

```
Primo accesso
  └─ Banner consenso cookie (CMP di terze parti, 625 partner)
       └─ Modal "How to Play" (si apre in automatico)
            · legenda statica: barra, Play, Next, rosso/giallo/verde
            · CTA secondaria "Sign in to track stats"
            └─ ✕ → Board vuoto (genere: Top Hits)

Loop di un genere (max 5 step)
  [Play] → suona da 0 fino allo step corrente → icona play↔pausa
  [Digita nella ricerca] → dropdown sopra l'input → click su un brano
       → l'input diventa un "chip" (♪ Titolo - Artista  ✕)
       → il bottone Skip diventa "Submit" (verde)
  [Submit] o [Skip]
       → bottone disabilitato durante la chiamata al server (~300–450 ms)
       → la riga i-esima si riempie (grigio "Skipped" / rosso / giallo / verde) con un pop
       → il marker avanza allo step successivo, la barra sblocca un segmento
       → al 1° invio i tab dei generi si disabilitano (il genere resta bloccato fino a fine partita)
  Ultimo step: il bottone diventa "Give up"

Fine genere (vittoria, 5 errori o Give up)
  → modal "You Won!" (header verde) / "Game Over" (header rosso)
  → [Next]: genere successivo non giocato · [Share]: copia negli appunti + toast
  → chiudendo il modal: board in stato "concluso" con Share / Results,
    "Play previous days" (strip di date), countdown "or come back in HH:MM:SS",
    carosello "Try our other games"
```

### Dettagli per stato

**Board iniziale**
- Righe vuote con outline, Play verde, Skip attivo. Nessun hint "premi Play": la legenda del modal iniziale fa da onboarding.

**Riproduzione**
- La riproduzione **riparte sempre da 0** e attraversa tutti i segmenti sbloccati.
- Il riempimento è guidato da JS (`style="width: X%"` aggiornato a ogni frame), **lineare** nel tempo e indipendente per segmento: il seg. 1 va a 100%, poi il seg. 2 parte da 0% e così via.
- Campionamento reale, snippet da 0,5 s: seg. 1 pieno a ~120 ms, seg. 2 da 7,5% a 100% tra ~120 e ~520 ms. Sincronizzato con l'audio, nessun easing.
- Il bottone passa a icona **pausa** durante l'ascolto e torna a **play** alla fine (scambio istantaneo di SVG, nessuna morph).
- Dopo l'ascolto il riempimento resta visibile: la barra fa anche da "memoria" di quanto hai già sentito.

**Ricerca / autocomplete**
- Il dropdown si apre **verso l'alto**, sopra l'input, e copre le righe tentativo: la lista resta vicina al pollice/cursore e non spinge giù il layout.
- `fade-in 100ms` all'apertura, **spinner** (`spin 0.5s`) per ~150 ms mentre arrivano i risultati, `fade-out 100ms` alla chiusura.
- Formato riga: `Titolo - **Artista**` (artista in grassetto), separatori sottili tra le righe, ~9 risultati visibili più scroll.
- Hover molto discreto (`#27282A`). Cursore `auto`, non `pointer`.
- La ricerca copre anche brani **fuori dal genere** (digitando "song" su Rock escono Rita Ora, Sisqo…). Il set di risposte non dà indizi.

**Selezione in due tempi (chip + Submit)**
- Il click su un risultato **non invia**: trasforma l'input in un chip con icona nota musicale e ✕ per annullare.
- Il bottone a destra passa da `Skip` (chiaro) a `Submit` (verde) con una transizione di 200 ms su colore e sfondo.
- Effetto: niente invii accidentali, e la conferma è nello stesso punto dove prima c'era Skip.

**Feedback del tentativo**
- Righe colorate piene, testo centrato `Titolo - Artista`.
- **Giallo** ("artista giusto, titolo sbagliato"): l'artista è avvolto in `<mark>` e reso in grassetto, il testo diventa scuro per il contrasto.
- **Skip** occupa comunque una riga ("Skipped", grigio muted): lo skip costa quanto un errore.

**Blocco del genere**
- Al primo Skip/Submit tutti i tab dei generi ricevono `disabled` e tornano attivi solo a fine partita. Impedisce di cambiare genere a metà, ma i tab appaiono solo "spenti", senza spiegazione.

---

## 5. Catalogo animazioni (misurate)

| Elemento | Trigger | Animazione | Durata / easing |
|---|---|---|---|
| Backdrop modal | apertura | `fade-in` (opacity 0→1) | 300 ms ease |
| Contenuto modal | apertura | `scale-in` (0.95→1) + `fade-in` | 200 ms ease |
| Backdrop modal | chiusura | `fade-out` | 200 ms |
| Contenuto modal | chiusura | `scale-out` + `fade-out` | 100 ms |
| **Riga skip / errata** | riempimento | `transform: scale(1.04)` → `none` | 120 ms andata + 120 ms ritorno |
| **Riga gialla** | riempimento | `transform: rotateZ(5deg)` → `none` (scatto/"wiggle") | 150 ms + 120 ms |
| **Riga verde** | riempimento | `transform: scale(1.1)` → `none` | 180 ms + 120 ms |
| Barra d'ascolto | Play | `width` in % via JS, lineare, sincronizzata con l'audio | durata dello snippet |
| Marker + etichetta durata | avanzamento step | **nessuna**: il nodo viene ri-renderizzato nella nuova posizione | 0 ms (salto) |
| Bottoni (Play, Skip, Submit) | hover / disabled / cambio ruolo | transizione `background-color, color, opacity` | 200 ms |
| Dropdown autocomplete | apertura / chiusura | `fade-in` / `fade-out` | 100 ms |
| Spinner ricerca e caricamento | fetch | `spin` | 500 ms loop |
| Statistiche nel modal | caricamento | skeleton `pulse` (opacity 1→0.5) poi `fade-in` | pulse 1,2 s · fade 100 ms |
| Toast "Copied to clipboard" | Share | `translate` + `opacity` (entra dal basso a destra) | 400 ms |
| Drawer laterale | hamburger | `slide-from-left-full` + `fade-in`; backdrop `fade-in` | 500 ms; backdrop 300 ms |
| Pallino "Want to work with us?" | sempre | `pingPulse` (scale 1→1.25→1, opacity 1→0.75→1) | 1,5 s loop |
| Carosello "Other games" | auto-rotazione | transizione su `font-size, color, opacity, background` della card attiva | 250 ms |
| Tab generi | cambio tab | **nessuna** (l'indicatore salta) | — |
| Segmented control Today/All time/Social | cambio | **nessuna** (`transition: none`) | — |

**Tempi percepiti di un turno (Submit):** click → disabled (~0 ms) → risposta server ~330–480 ms → riga + pop + nuovo marker nello stesso frame → bottone riattivato. **Fine partita:** risposta → pop dell'ultima riga → modal dopo ~20–30 ms → statistiche visibili dopo ~100–130 ms (prima c'è lo skeleton).

**Il trucco del pop.** Le due classi CSS si scambiano a distanza di ~120 ms: la prima imposta `transform: scale(1.04); transition: transform 120ms`, la seconda `transform: none`. Niente keyframe: solo due stati consecutivi.

---

## 6. Schermate di fine partita

### Modal "You Won!" / "Game Over"
- **Header pieno** verde (vittoria) o rosso (sconfitta), titolo in clashdisplay bianco. È il segnale più forte di tutta l'esperienza.
- "THE SONG WAS" (maiuscoletto grigio) sopra `Titolo - Artista` in grande.
- **Segmented control** Today · All time · Social:
  - *Today*: "Solved in" (numero o **X**) | "Average" della community.
  - *All time*: Played | Average | Best Streak.
  - *Social*: Your rank | Players più un empty state con icona, "See how your friends did" e CTA "Sign in".
- **Guess Distribution** (Recharts, barre orizzontali 1–5 + X). La barra dell'utente è evidenziata nel colore dell'esito (verde o rosso), le altre sono grigie. Data in alto a destra.
- Riga di contesto sotto il grafico: "You've placed in the top 15.9% today" / "You and 24.1% of others failed today's game". Confronto sociale immediato, anche da anonimi.
- **Player SoundCloud** integrato (pill bianca, pulsante arancio, timeline, durata totale): alla vittoria parte da solo, il brano completo è la ricompensa.
- CTA: **Share** (secondaria, outline) e **Next** (primaria, verde).

### Board dopo la partita
- Le righe restano con i colori finali, la barra è "spenta".
- Al posto di ricerca e Play compaiono **Share** (verde) e **Results** (outline), che riapre il modal.
- **Play previous days**: strip orizzontale di giorni del mese (oggi = cerchio verde) più un'icona calendario.
- **Countdown** "or come back in 17:21:16", aggiornato ogni secondo: crea l'appuntamento quotidiano.
- **Try our other games**: carosello auto-rotante di card (Wordless, Spelling Bee, More/less, Clueless, Guessless); la card del gioco corrente ha la spunta verde.

### Testo condiviso (Share → appunti)
```
Songless #468

⬜🟥⬜⬜⬜ [Top Hits]
⬜⬜⬜⬜⬜ [Pop]
⬜🟥⬜⬜🟨 [Rock]
⬜⬜⬜⬜⬜ [Hip Hop]
⬜🟥🟩⬛⬛ [EDM]

Play Today's Game: https://less.gg/songless
```
⬜ skip · 🟥 errato · 🟨 artista giusto · 🟩 corretto · ⬛ step non usato. Riassume **tutti i generi del giorno** in un solo messaggio, senza spoiler.

---

## 7. Navigazione secondaria

- **Drawer (hamburger):** brand "Lessgames", elenco giochi in maiuscolo con chevron espandibili (spunta verde su quelli completati), "December activity" con i giorni giocati e la frase "Play a game to keep the streak alive!", poi Feedback, "Want to work with us?" (con il pallino che pulsa), social, link legali.
- **Archivio (calendario):** pagina separata `/archive?game=songless` con select del gioco, badge streak (fiamma arancio), "Played", calendario del mese **sfocato** dietro un paywall ("Unlock the Full Archive", CTA Subscribe).
- **How to Play** (`?`): lo stesso modal del primo accesso.
- Nel DOM esiste un avviso del tipo "Oh no! We can't fit every…", probabilmente un fallback per viewport troppo piccoli. Non l'ho visto renderizzato.

---

## 8. Cosa funziona (da riprendere)

1. **Bottone unico che cambia ruolo** (Skip → Submit → Give up): una sola zona da guardare, nessun bottone disabilitato in mostra.
2. **Selezione in due tempi** con chip annullabile: niente tentativi bruciati per un click sbagliato nell'elenco.
3. **Pop graduato per esito**: rinforzo emotivo proporzionale, quasi gratis da implementare.
4. **Lo skip occupa una riga**: il costo è visibile e coerente.
5. **Barra segmentata proporzionale** con riempimento sincronizzato all'audio: si vede subito quanto vale il prossimo step.
6. **Dropdown verso l'alto**: non sposta il layout e resta vicino al pollice su mobile.
7. **Giallo con l'artista evidenziato**: spiega da solo perché è giallo, senza legenda.
8. **Modal finale ricco ma ordinato**: esito, risposta, confronto con gli altri, ascolto completo, condivisione.
9. **Animazioni brevi** (≤ 200 ms per tutto ciò che è legato a un'azione; 300–500 ms solo per overlay e drawer).

## 9. Criticità UX / accessibilità

| # | Problema | Impatto |
|---|---|---|
| 1 | Autocomplete **senza navigazione da tastiera** (frecce/Invio non fanno nulla) e senza `role="listbox"`/`option`/`aria-activedescendant` | Inaccessibile da tastiera e screen reader; lento per chi digita |
| 2 | Hover dei risultati quasi invisibile (`#27282A` su `#1E2021`) e cursore non `pointer` | Affordance debole |
| 3 | Il **marker salta** allo step successivo senza transizione | Si perde il momento "hai sbloccato altro tempo" |
| 4 | Etichetta "15 seconds" **centrata sul marker**, all'ultimo step esce dal bordo destro della barra | Imperfezione visiva |
| 5 | Tab dei generi disabilitati a metà partita **senza spiegazione** | Sembrano rotti |
| 6 | **Esc / chiusura del modal** dopo una sconfitta porta subito al genere successivo | Spaesante: si perde lo stato concluso appena visto |
| 7 | Rosso/verde come unico codice dell'esito nelle righe (niente icone) | Problema per daltonici (deuteranopia); il giallo si salva grazie al testo scuro e al grassetto |
| 8 | Play senza `aria-label`, icone header solo grafiche | Screen reader |
| 9 | Primo accesso: CMP cookie **e poi** modal How to Play, due blocchi prima di giocare | Attrito iniziale |
| 10 | Tab e segmented control senza indicatore animato | Meno rifinito del resto |

---

## 10. Raccomandazioni per Guess the Song

Il nostro prodotto è diverso (round da 5/10/20/30 brani, pool scelto dal giocatore, anteprime iTunes da 30 s, UI in italiano, niente backend), quindi riprenderei **i pattern**, non la struttura giornaliera.

### Da adottare subito
1. **Bottone d'azione che cambia ruolo:** `Salta` → `Conferma` (dopo la scelta) → `Mi arrendo` all'ultimo step.
2. **Chip di selezione** con ✕ al posto dell'invio diretto dal dropdown.
3. **Pop graduato sulle righe** (copiabile quasi alla lettera):
   ```css
   .guess-row { transition: transform 120ms; }
   .guess-row.is-pop-skip,
   .guess-row.is-pop-wrong   { transform: scale(1.04); transition-duration: 120ms; }
   .guess-row.is-pop-partial { transform: rotate(5deg); transition-duration: 150ms; }
   .guess-row.is-pop-correct { transform: scale(1.1);  transition-duration: 180ms; }
   ```
   ```js
   row.classList.add(`is-pop-${verdict}`);
   setTimeout(() => row.classList.remove(`is-pop-${verdict}`), 130);
   ```
   Rispettare `prefers-reduced-motion` sostituendo il transform con un semplice flash di opacità.
4. **Riempimento della barra sincronizzato** con `audio.currentTime` in `requestAnimationFrame` (non un timer CSS), ripartendo sempre da 0 e lasciando il riempimento visibile dopo l'ascolto.
5. **Giallo = artista giusto** con l'artista evidenziato in grassetto e testo scuro.
6. **Dropdown verso l'alto** sopra l'input, fade 100 ms, spinner durante il fetch iTunes (che è rate-limited e quindi spesso lento).

### Da fare meglio di loro
7. **Tastiera completa nell'autocomplete:** ↑/↓, Invio, Esc; `role="combobox"` / `listbox` / `option`; `aria-activedescendant`.
8. **Animare il marker** (`transition: left 250ms cubic-bezier(.2,.8,.2,1)`) e tenere l'etichetta dentro la barra (`clamp` sulla posizione o ancoraggio a destra all'ultimo step).
9. **Icona oltre al colore** in ogni riga (✕ / ≈ / ✓) per daltonici.
10. **Niente auto-advance alla chiusura del modal:** "Prossimo brano" esplicito, Esc chiude e basta.
11. **Onboarding leggero:** niente modal bloccante al primo accesso; un hint inline sul Play ("Tocca per ascoltare 0,1 s") che sparisce al primo ascolto.

### Da adattare al nostro formato a round
12. **Reveal per brano** (non solo a fine round): mini-card con copertina iTunes, titolo/artista e i 30 s di anteprima in riproduzione, come la ricompensa SoundCloud di Songless.
13. **Riepilogo di fine round** in stile modal Songless: header pieno (colore secondo il punteggio), punteggio, distribuzione "indovinati allo step 1…5 / X" per brano, CTA `Condividi` e `Nuovo round`.
14. **Testo da condividere** a griglia emoji, una riga per brano (o compressa per i round da 20–30):
    ```
    Guess the Song · Anni '90 · Rock · 10 brani
    🟩⬛⬛⬛⬛  🟥🟨🟩⬛⬛  ⬜⬜⬜⬜🟥 …
    Punteggio 6/10
    ```
15. **Durate degli step:** con anteprime da 30 s possiamo arrivare più in là (per esempio 0,1 / 0,5 / 2 / 6 / 15 / 30), ma la barra va tenuta **proporzionale** con una larghezza minima per i segmenti brevi (Songless usa 7px per 0,1 s).

### Motion budget suggerito (allineato a Songless)
- Feedback di un'azione (pop, cambio bottone): **120–200 ms**
- Dropdown e tooltip: **100 ms**
- Modal: backdrop **300 ms**, contenuto **200 ms** in apertura / **100 ms** in chiusura
- Drawer / pannelli laterali: **400–500 ms**
- Toast: **400 ms**
- Loop decorativi: al massimo uno per schermata (Songless ha solo il pallino che pulsa)

---

## 11. Non verificato / aperto

- Durata esatta del 4° step (stimata ~6–7 s dalla proporzione della barra).
- Comportamento su mobile e su viewport piccoli (non ho ridimensionato la finestra).
- Flusso da utente loggato (Social, streak, statistiche sincronizzate).
- Animazione d'ingresso delle barre Recharts: il grafico era già visibile al primo screenshot.
