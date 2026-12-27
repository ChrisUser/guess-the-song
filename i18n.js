/* ============================================================
   Guess the Song — UI strings (Italian / English).
   The language follows the user's system/browser preferences:
   the first of navigator.languages we support wins, else English.
   Static markup uses data-i18n attributes (see applyStatic below):
     data-i18n="key"            → textContent
     data-i18n-html="key"       → innerHTML (our own strings only)
     data-i18n-attr="aria-label:key; placeholder:key2"
   Dynamic strings go through t("key", ...args): an entry is either
   a string or a function of the args.
   ============================================================ */
"use strict";

const STRINGS = {
  it: {
    // document
    "doc.description": "Indovina il brano da uno spezzone di 0,1 secondi.",

    // header
    "top.exit": "Esci dal round",
    "top.home": "Guess the Song, torna alla selezione",
    "top.help": "Come si gioca",

    // setup
    "setup.title": "Da dove peschiamo?",
    "setup.lede": "Decennio e genere si combinano: <b>Anni '80 + Rock</b> vuol dire solo rock degli anni '80. Lascia tutto vuoto per pescare dall'intero catalogo.",
    "setup.eras": "Decenni",
    "setup.genres": "Generi",
    "setup.genreMode": "Combina i generi",
    "setup.genreAny": "Almeno uno",
    "setup.genreAll": "Tutti insieme",
    "setup.exTitle": "Artisti da evitare",
    "setup.exClear": "Svuota",
    "setup.exTokens": "Artisti esclusi",
    "setup.exPlaceholder": "Cerca un artista da escludere",
    "setup.exSuggest": "Artisti del catalogo",
    "setup.exNote": "Non usciranno i loro brani, né quelli in cui compaiono come ospiti.",
    "setup.exRemove": (name) => `Rimetti ${name} nel pool`,
    "setup.exNone": "Nessun artista del catalogo con questo nome.",
    "setup.year": "Anno esatto",
    "setup.yearPlaceholder": "es. 1992",
    "setup.yearRange": (a, b) => `Inserisci un anno tra ${a} e ${b}.`,
    "setup.yearOn": "Anno esatto attivo: i decenni selezionati vengono ignorati.",
    "setup.yearOff": "Facoltativo. Restringe il round a un solo anno.",
    "setup.size": "Brani nel round",
    "setup.play": "Gioca",
    "setup.songs": "brani",
    "setup.clear": "Azzera i filtri",
    "setup.genresAll": (list) => `Solo artisti che sono insieme ${list}.`,
    "setup.genresAny": (list) => `Artisti ${list}: basta uno dei generi.`,
    "setup.and": " e ",
    "setup.or": " o ",
    "setup.excluded": (n) => ` (${n} ${n === 1 ? "escluso" : "esclusi"})`,
    "setup.poolAll": (n, ex) => `Nessun filtro: si pesca da ${n} artisti del catalogo${ex}.`,
    "setup.poolNone": "Nessun artista corrisponde a questa combinazione. Allarga la selezione.",
    "setup.poolSmall": (n) => `Pool ristretto: ${n} artisti. Il round potrebbe avere meno brani del previsto.`,
    "setup.pool": (n, adj, ex) => `${n} artisti nel pool${adj ? `, più ${adj} di confine` : ""}${ex}.`,

    // eras & genres
    "era.60s": "Anni '60", "era.70s": "Anni '70", "era.80s": "Anni '80", "era.90s": "Anni '90",
    "era.00s": "Anni 2000", "era.10s": "Anni 2010", "era.20s": "Anni 2020",
    "genre.p": "Pop", "genre.r": "Rock", "genre.h": "Hip-hop", "genre.e": "Dance",
    "genre.s": "R&B", "genre.d": "Disco", "genre.i": "Italiana",

    // loading & errors
    "load.title": "Preparo il round…",
    "load.msg": (n) => `Preparo ${n} brani per il tuo round…`,
    "load.short": (got, want) => `Trovati ${got} brani su ${want}: il pool è ristretto.`,
    "err.rate": "iTunes sta limitando le richieste. Aspetta un minuto e riprova.",
    "err.empty": "Nessun brano trovato per questa combinazione. Prova ad allargare decenni o generi.",
    "err.network": "Non riesco a contattare iTunes. Controlla la connessione e riprova.",
    "err.catalog": "Catalogo mancante (data/artists.js).",

    // game
    "game.label": "Partita",
    "game.songWord": "Brano",
    "game.slots": "Tentativi",
    "game.loading": "Carico l'anteprima…",
    "game.offline": "Connessione assente: riprendo appena torna la rete…",
    "game.swapped": "Anteprima non disponibile: ho cambiato brano.",
    "game.dropped": "Anteprima non disponibile: brano saltato.",
    "game.worth": "Vale",
    "game.got": "Presi",
    "game.pointsWord": "punti",
    "game.full": "Brano completo",
    "game.hintStatic": "Tocca per ascoltare <b>0,1 secondi</b>",
    "game.play": (sec) => `Ascolta ${sec}`,
    "game.playAll": "Ascolta tutta l'anteprima",
    "game.stop": "Ferma",
    "game.listen": "Ascolta",
    "game.searchLabel": "Cerca un brano: titolo o artista",
    "game.searchPlaceholder": "Cerca un brano",
    "game.pickClear": "Annulla la scelta",
    "game.suggestions": "Brani suggeriti",
    "game.skip": "Salta",
    "game.confirm": "Conferma",
    "game.giveup": "Mi arrendo",
    "game.next": "Prossimo brano",
    "game.toResults": "Vedi il risultato",
    "game.slotFree": (i) => `Tentativo ${i}: libero`,
    "game.slotUsed": (i, what) => `Tentativo ${i}: ${what}`,
    "game.skipped": "Saltato",
    "game.tried": "Hai già provato questo brano.",
    "game.pickFromList": "Scegli un brano dall'elenco.",
    "game.cover": (title) => `Copertina di ${title}`,
    "game.won": (sec, n) => `punti · indovinato con ${sec}${n > 1 ? `, al tentativo ${n}` : ""}`,
    "game.partial": "punti · titolo giusto, ma era un altro artista",
    "game.lost": "punti · era questo",
    "sec.short": (s) => `${s} s`,
    "sec.long": (s, one) => `${s} ${one ? "secondo" : "secondi"}`,

    // verdicts & tiers
    "verdict.wrong": "sbagliato",
    "verdict.artist": "artista giusto",
    "verdict.title": "titolo giusto, altro artista",
    "verdict.right": "esatto",
    "verdict.skip": "saltato",
    "tier.1": "Facile",
    "tier.2": "Difficile",
    "tier.3": "Molto difficile",

    // search
    "sug.none": "Nessun brano trovato. Prova con il nome dell'artista.",
    "sug.tried": "già provato",
    "sug.more": (n) => `Altri ${n} brani: aggiungi una parola del titolo per trovarli.`,
    "sug.remote": "Cerco su iTunes…",

    // results
    "rank.0": "Juke-box umano",
    "rank.1": "Orecchio d'oro",
    "rank.2": "Habitué della radio",
    "rank.3": "Fischietta sotto la doccia",
    "rank.4": "Ascoltatore distratto",
    "rank.5": "Ancora da sintonizzare",
    "res.of": (max) => `su ${max}`,
    "res.attempts": "Tentativi per brano",
    "res.dist": "Distribuzione dei tentativi",
    "res.guessed": "Indovinati",
    "res.fastest": "il più rapido:",
    "res.won": (a, b) => `${a} su ${b}`,
    "res.noFast": "nessuno",
    "res.firstBest": "primo record su questo pool",
    "res.noBest": "nessun record ancora",
    "res.newBest": (prev) => `nuovo record (prima ${prev})`,
    "res.best": (prev) => `record su questo pool: ${prev}`,
    "res.missed": "Non indovinati",
    "res.atAttempt": (i) => `Al tentativo ${i}`,
    "res.share": "Condividi",
    "res.again": "Nuovo round",
    "res.change": "Cambia selezione",
    "res.recap": "I brani del round",
    "res.onlyTitle": "solo titolo",
    "res.lost": "mancato",
    "res.revealed": "rivelato",
    "res.year": (y) => `Anno ${y}`,
    "res.everything": "Tutto il catalogo",
    "res.shareText": (pool, n, rows, score, max, rank) => `Guess the Song · ${pool} · ${n} brani\n\n${rows}\n\nPunteggio ${score}/${max} · ${rank}`,
    "res.copied": "Risultato copiato negli appunti.",
    "res.copyFail": "Copia non riuscita.",

    // dialogs
    "dlg.close": "Chiudi",
    "help.title": "Come si gioca",
    "help.lede": "Ascolta uno spezzone e cerca il brano. Ogni errore o salto sblocca uno spezzone più lungo, ma il brano vale meno.",
    "help.play": "Ascolta lo spezzone sbloccato",
    "help.skipKey": "Salta",
    "help.skip": "Passa allo spezzone successivo",
    "help.wrong": "Artista e brano sbagliati",
    "help.artist": "Artista giusto, brano sbagliato",
    "help.title2": "Titolo giusto, altro artista: metà punti",
    "help.right": "Indovinato!",
    "help.tiers": `Il round va dal brano più famoso al meno noto. Il colore del tasto play indica la difficoltà: <span class="tier-dot t1"></span>facile, <span class="tier-dot t2"></span>difficile, <span class="tier-dot t3"></span>molto difficile.`,
    "help.foot": "Sei tentativi per brano, da 0,1 a 30 secondi: da 1000 punti a 200. Scegli un brano dall'elenco e premi Conferma.",
    "exit.title": "Uscire dal round?",
    "exit.lede": "Il punteggio di questo round andrà perso.",
    "exit.stay": "Continua",
    "exit.go": "Esci",
    "exit.confirm": "Uscire dal round? I progressi andranno persi.",
  },

  en: {
    "doc.description": "Guess the song from a 0.1-second snippet.",

    "top.exit": "Leave the round",
    "top.home": "Guess the Song, back to the selection",
    "top.help": "How to play",

    "setup.title": "Where do we dig?",
    "setup.lede": "Decade and genre combine: <b>'80s + Rock</b> means only '80s rock. Leave everything empty to draw from the whole catalogue.",
    "setup.eras": "Decades",
    "setup.genres": "Genres",
    "setup.genreMode": "Combine genres",
    "setup.genreAny": "Any of them",
    "setup.genreAll": "All together",
    "setup.exTitle": "Artists to avoid",
    "setup.exClear": "Clear",
    "setup.exTokens": "Excluded artists",
    "setup.exPlaceholder": "Search an artist to exclude",
    "setup.exSuggest": "Catalogue artists",
    "setup.exNote": "Their songs won't come up, nor the ones they guest on.",
    "setup.exRemove": (name) => `Put ${name} back in the pool`,
    "setup.exNone": "No catalogue artist with this name.",
    "setup.year": "Exact year",
    "setup.yearPlaceholder": "e.g. 1992",
    "setup.yearRange": (a, b) => `Enter a year between ${a} and ${b}.`,
    "setup.yearOn": "Exact year on: the selected decades are ignored.",
    "setup.yearOff": "Optional. Narrows the round down to one year.",
    "setup.size": "Songs per round",
    "setup.play": "Play",
    "setup.songs": "songs",
    "setup.clear": "Reset filters",
    "setup.genresAll": (list) => `Only artists who are ${list} at once.`,
    "setup.genresAny": (list) => `${list} artists: any one genre is enough.`,
    "setup.and": " and ",
    "setup.or": " or ",
    "setup.excluded": (n) => ` (${n} excluded)`,
    "setup.poolAll": (n, ex) => `No filters: drawing from ${n} catalogue artists${ex}.`,
    "setup.poolNone": "No artist matches this combination. Widen the selection.",
    "setup.poolSmall": (n) => `Small pool: ${n} artists. The round may have fewer songs than planned.`,
    "setup.pool": (n, adj, ex) => `${n} artists in the pool${adj ? `, plus ${adj} borderline` : ""}${ex}.`,

    "era.60s": "'60s", "era.70s": "'70s", "era.80s": "'80s", "era.90s": "'90s",
    "era.00s": "2000s", "era.10s": "2010s", "era.20s": "2020s",
    "genre.p": "Pop", "genre.r": "Rock", "genre.h": "Hip-hop", "genre.e": "Dance",
    "genre.s": "R&B", "genre.d": "Disco", "genre.i": "Italian",

    "load.title": "Getting the round ready…",
    "load.msg": (n) => `Picking ${n} songs for your round…`,
    "load.short": (got, want) => `Found ${got} songs out of ${want}: the pool is small.`,
    "err.rate": "iTunes is throttling requests. Wait a minute and try again.",
    "err.empty": "No songs found for this combination. Try widening decades or genres.",
    "err.network": "Can't reach iTunes. Check your connection and try again.",
    "err.catalog": "Catalogue missing (data/artists.js).",

    "game.label": "Game",
    "game.songWord": "Song",
    "game.slots": "Attempts",
    "game.loading": "Loading the preview…",
    "game.offline": "No connection: resuming as soon as you're back online…",
    "game.swapped": "Preview unavailable: switched to another song.",
    "game.dropped": "Preview unavailable: song skipped.",
    "game.worth": "Worth",
    "game.got": "Scored",
    "game.pointsWord": "points",
    "game.full": "Full song",
    "game.hintStatic": "Tap to hear <b>0.1 seconds</b>",
    "game.play": (sec) => `Play ${sec}`,
    "game.playAll": "Play the whole preview",
    "game.stop": "Stop",
    "game.listen": "Play",
    "game.searchLabel": "Search a song: title or artist",
    "game.searchPlaceholder": "Search a song",
    "game.pickClear": "Clear the choice",
    "game.suggestions": "Suggested songs",
    "game.skip": "Skip",
    "game.confirm": "Submit",
    "game.giveup": "Give up",
    "game.next": "Next song",
    "game.toResults": "See the results",
    "game.slotFree": (i) => `Attempt ${i}: empty`,
    "game.slotUsed": (i, what) => `Attempt ${i}: ${what}`,
    "game.skipped": "Skipped",
    "game.tried": "You already tried this song.",
    "game.pickFromList": "Pick a song from the list.",
    "game.cover": (title) => `Cover of ${title}`,
    "game.won": (sec, n) => `points · guessed with ${sec}${n > 1 ? `, on attempt ${n}` : ""}`,
    "game.partial": "points · right title, but a different artist",
    "game.lost": "points · this was it",
    "sec.short": (s) => `${s} s`,
    "sec.long": (s, one) => `${s} ${one ? "second" : "seconds"}`,

    "verdict.wrong": "wrong",
    "verdict.artist": "right artist",
    "verdict.title": "right title, other artist",
    "verdict.right": "correct",
    "verdict.skip": "skipped",
    "tier.1": "Easy",
    "tier.2": "Hard",
    "tier.3": "Very hard",

    "sug.none": "No songs found. Try the artist's name.",
    "sug.tried": "already tried",
    "sug.more": (n) => `${n} more songs: add a word from the title to find them.`,
    "sug.remote": "Searching iTunes…",

    "rank.0": "Human jukebox",
    "rank.1": "Golden ear",
    "rank.2": "Radio regular",
    "rank.3": "Shower whistler",
    "rank.4": "Absent-minded listener",
    "rank.5": "Still tuning in",
    "res.of": (max) => `of ${max}`,
    "res.attempts": "Attempts per song",
    "res.dist": "Attempt distribution",
    "res.guessed": "Guessed",
    "res.fastest": "fastest:",
    "res.won": (a, b) => `${a} of ${b}`,
    "res.noFast": "none",
    "res.firstBest": "first record on this pool",
    "res.noBest": "no record yet",
    "res.newBest": (prev) => `new record (was ${prev})`,
    "res.best": (prev) => `record on this pool: ${prev}`,
    "res.missed": "Not guessed",
    "res.atAttempt": (i) => `On attempt ${i}`,
    "res.share": "Share",
    "res.again": "New round",
    "res.change": "Change selection",
    "res.recap": "Songs in this round",
    "res.onlyTitle": "title only",
    "res.lost": "missed",
    "res.revealed": "revealed",
    "res.year": (y) => `Year ${y}`,
    "res.everything": "Whole catalogue",
    "res.shareText": (pool, n, rows, score, max, rank) => `Guess the Song · ${pool} · ${n} songs\n\n${rows}\n\nScore ${score}/${max} · ${rank}`,
    "res.copied": "Result copied to the clipboard.",
    "res.copyFail": "Couldn't copy.",

    "dlg.close": "Close",
    "help.title": "How to play",
    "help.lede": "Listen to a snippet and find the song. Every miss or skip unlocks a longer snippet, but the song is worth less.",
    "help.play": "Play the unlocked snippet",
    "help.skipKey": "Skip",
    "help.skip": "Move on to the next snippet",
    "help.wrong": "Wrong artist and song",
    "help.artist": "Right artist, wrong song",
    "help.title2": "Right title, other artist: half points",
    "help.right": "Got it!",
    "help.tiers": `The round goes from the most famous song to the least known. The play button's colour shows the difficulty: <span class="tier-dot t1"></span>easy, <span class="tier-dot t2"></span>hard, <span class="tier-dot t3"></span>very hard.`,
    "help.foot": "Six attempts per song, from 0.1 to 30 seconds: from 1000 points down to 200. Pick a song from the list and press Submit.",
    "exit.title": "Leave the round?",
    "exit.lede": "This round's score will be lost.",
    "exit.stay": "Keep playing",
    "exit.go": "Leave",
    "exit.confirm": "Leave the round? Your progress will be lost.",
  },
};

const LANG = (() => {
  const prefs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""]);
  for (const tag of prefs) {
    const base = String(tag || "").toLowerCase().split("-")[0];
    if (STRINGS[base]) return base;
  }
  return "en";
})();
const LOCALE = LANG === "it" ? "it-IT" : "en-GB";

function t(key, ...args) {
  const v = STRINGS[LANG][key] ?? STRINGS.en[key];
  if (v == null) return key;
  return typeof v === "function" ? v(...args) : v;
}

// Fill the static markup once, before the app wires itself up.
function applyStatic(root = document) {
  document.documentElement.lang = LANG;
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.content = t("doc.description");
  root.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll("[data-i18n-attr]").forEach((el) => {
    el.dataset.i18nAttr.split(";").forEach((pair) => {
      const [attr, key] = pair.split(":").map((s) => s.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    });
  });
}
applyStatic();
