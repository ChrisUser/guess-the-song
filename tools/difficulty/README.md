# Difficoltà dei brani

Genera `data/tiers.js`, che dice al gioco quali brani sono **facili** (verde), **difficili** (rosso) e **molto difficili** (viola). I brani che non compaiono sono praticamente sconosciuti e il gioco non li usa mai.

Serve Node 18 o più recente, senza dipendenze. Lanciare i comandi dalla cartella del progetto.

## Quando il catalogo cambia (`data/artists.js`)

Per un catalogo cambiato bastano due comandi, senza Claude:

```sh
node tools/difficulty/1-fetch.mjs     # scarica solo gli artisti nuovi (iTunes, Deezer, Wikidata)
node tools/difficulty/3-build.mjs     # rigenera data/tiers.js
```

Gli artisti e i brani senza giudizio sono classificati dal **modello automatico** (`model.json`), che usa solo dati scaricati dagli script: ascolti e fan su Deezer, posizione tra i brani dell'artista, numero di versioni del brano (live, raccolte) su iTunes e Deezer, numero di lingue in cui il brano ha una pagina Wikipedia (da Wikidata), anno, epoca, genere, lingua del titolo.

Il giudizio di Claude è un passo facoltativo, che migliora soprattutto i brani facili:

```sh
node tools/difficulty/2-prepare.mjs   # prepara in work/ i brani mai giudicati e le istruzioni PROMPT.md
#   → chiedi a Claude Code: «esegui tools/difficulty/work/PROMPT.md sui file in work/»
node tools/difficulty/3-build.mjs
```

Con `node tools/difficulty/4-train.mjs` riaddestri il modello sui giudizi presenti, per esempio dopo averne aggiunti altri; ci vuole circa un minuto. Lo script stampa l'accuratezza misurata su artisti che il modello non ha mai visto. `node tools/difficulty/3-build.mjs --auto` classifica tutto il catalogo con il solo modello, ignorando ogni giudizio.

**Accuratezza del modello** su artisti mai visti, dicembre 2026:
- fascia esatta 69,6%, al massimo una fascia di scarto 99,3%;
- quando dice "facile" ha ragione l'82% delle volte e trova circa 1 brano facile su 4.

È prudente per scelta: senza giudizio, gli artisti nuovi danno pochi brani facili. La soglia `EASY_PRECISION` in `4-train.mjs` regola il compromesso; `CURVE=1 SKIP_CV=1 node tools/difficulty/4-train.mjs` stampa la curva tra precisione e brani facili trovati.

- **Artisti aggiunti:** il passo 1 scarica solo loro, pochi secondi per artista, e il passo 3 li classifica con il modello.
- **Artisti tolti:** basta il passo 3, che li esclude da `tiers.js`. I loro dati restano in cache e giudizi, così vengono riusati se tornano.
- **Brani nuovi su iTunes per un artista già giudicato:** li classifica il modello; il passo 2, se usato, li propone da giudicare.
- **Brani spariti da iTunes:** il passo 3 li ignora.
- Il passo 3 avvisa se un artista non ha nessun brano giocabile o non è ancora stato scaricato.

Per aggiornare gli ascolti di tutti i brani, per esempio una volta l'anno: `node tools/difficulty/1-fetch.mjs --refresh` (circa un'ora). Per un solo artista: `--artist <id iTunes>`.

## Come viene decisa la fascia di un brano

1. **Giudizio** (`judgements/*.txt`): per ogni brano, quanto lo riconosce un giocatore italiano medio. Le righe hanno il formato `id|E=…|H=…|V=…|X=…`. Se lo stesso artista compare in più file, vale il file più recente in ordine alfabetico.
2. **Revisione severa dei facili** (`judgements/review-*.txt`, righe `id|chiave|keep` o `id|chiave|demote`): un brano "demote" diventa difficile.
3. **Controllo con gli ascolti su Deezer:**
   - un facile che quasi nessuno ascolta diventa difficile;
   - uno sconosciuto ascoltatissimo diventa molto difficile.
   Le soglie sono in cima a `3-build.mjs`, separate per artisti italiani e internazionali.
4. **Senza giudizio:** decide il modello automatico (`model.mjs`). Sono due insiemi di alberi di decisione: uno separa scartati, molto difficili e difficili, l'altro riconosce i facili con precisione almeno dell'80%. Se manca `model.json`, valgono i soli ascolti.

## File

| File | Contenuto |
|---|---|
| `lib.mjs` | catalogo, regole dei titoli prese da `app.js`, rete con DNS di riserva |
| `cache/songs.json` | per ogni artista: brani candidati, anni, versioni, ascolti, fan, pagine Wikipedia |
| `model.mjs`, `model.json` | modello automatico e suoi parametri addestrati |
| `judgements/` | giudizi e revisioni, da conservare |
| `work/` | file temporanei per il giudizio, rigenerati dal passo 2 |

**Rete:** se il DNS di casa rifiuta un dominio, gli script usano DNS-over-HTTPS di 1.1.1.1. Il ritmo delle richieste rispetta i limiti delle API: iTunes circa 20 al minuto, Deezer 50 ogni 5 secondi, Wikidata una richiesta ogni 1,5 secondi. Se la rete cade, lo script riprova fino a circa 15 minuti; se si ferma comunque, salva il lavoro fatto e alla riesecuzione riparte da lì.

**Test senza toccare i dati veri:** variabili `CATALOG`, `CACHE_FILE`, `JUDGE_DIR`, `WORK_DIR`, `TIERS_OUT`, `MODEL_FILE`.
