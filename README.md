# Guess the Song

Indovina il brano da uno spezzone che parte da **0,1 secondi**. Ogni errore o salto sblocca un ascolto più lungo (0,5 · 2 · 6 · 15 · 30 s), ma il brano vale meno punti.

**Gioca:** https://chrisuser.github.io/guess-the-song/

È un sito statico: HTML, CSS e JavaScript senza framework né build. I brani e le anteprime audio arrivano dalle API pubbliche di iTunes, che non richiedono chiavi.

## Struttura

```
index.html            la pagina: le quattro schermate (selezione, caricamento, partita, risultati) e i dialoghi
style.css             tutto lo stile: token di colore, layout, animazioni, colori delle fasce di difficoltà
app.js                la logica del gioco (vedi sotto)
i18n.js               testi dell'interfaccia in italiano e inglese
data/
  artists.js          catalogo: ~1.300 artisti con generi, decenni e id iTunes
  tiers.js            difficoltà di ogni brano (facile / difficile / molto difficile), generato da tools/
tools/difficulty/     pipeline offline che classifica i brani e rigenera data/tiers.js (ha un suo README)
.github/workflows/    deploy automatico su GitHub Pages
DESIGN.md, PRODUCT.md documenti di progetto: direzione visiva e obiettivi del prodotto
```

### Le sezioni di `app.js`

| Sezione | Cosa fa |
|---|---|
| Config | durata degli ascolti, punti, decenni e generi |
| Normalizzazione | confronto di titoli e artisti: accenti, featuring, alias ("Sabrina" = "Sabrina Salerno"), titoli alternativi |
| Catalogo e round | filtra gli artisti per decennio, genere e anno, chiede i brani a iTunes, scarta quelli sconosciuti e ordina il round dal più facile al più difficile |
| Motore audio | scarica e decodifica l'anteprima con Web Audio, che taglia gli ascolti al campione esatto; se il browser non lo supporta usa un normale `<audio>` |
| Punto d'attacco | analizza l'anteprima e fa partire la clip su un momento pieno della canzone, così anche 0,1 s dice qualcosa |
| Schermate | selezione, partita (forma d'onda, tentativi, ricerca), risultati e condivisione |

## Lingua

L'interfaccia segue la lingua del sistema o del browser: **italiano** se è la lingua preferita, altrimenti **inglese**. Tutti i testi stanno in `i18n.js`:

- nell'HTML gli elementi indicano la loro chiave con `data-i18n`, `data-i18n-html` o `data-i18n-attr`;
- in `app.js` si usa `t("chiave", …argomenti)`.

Per aggiungere una lingua basta aggiungere un blocco con le stesse chiavi in `STRINGS`. Le chiavi mancanti ricadono sull'inglese.

## Sviluppo in locale

Non serve installare niente: basta un server statico nella cartella del progetto.

```sh
python3 -m http.server 8000
# poi apri http://localhost:8000
```

Funziona anche aprendo `index.html` direttamente nel browser.

## Pubblicazione

Ogni push sul branch **`production`** avvia il workflow `.github/workflows/pages.yml`, che pubblica su GitHub Pages solo i file del gioco (`index.html`, `app.js`, `i18n.js`, `style.css`, `data/`). Lo sviluppo avviene su `main`; per pubblicare:

```sh
git checkout production && git merge main && git push && git checkout main
```

Il workflow si può lanciare anche a mano da **Actions → Deploy su GitHub Pages → Run workflow**.

## Difficoltà dei brani

La difficoltà di ogni brano viene calcolata offline e salvata in `data/tiers.js`. Il calcolo usa la popolarità su Deezer, la presenza su Wikipedia/Wikidata e un piccolo modello statistico, e non serve nessun servizio a pagamento. I brani praticamente sconosciuti vengono scartati e non escono mai nei round.

Per aggiungere artisti o ricalcolare le fasce vedi [`tools/difficulty/README.md`](tools/difficulty/README.md).
