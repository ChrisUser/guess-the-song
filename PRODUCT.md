# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Friends and music lovers playing a quick "name that tune" game in the browser, alone or passing the phone around a room. Italian-speaking; UI copy is in Italian.

## Product Purpose
Guess the Song builds a round of real song previews from a pool the player picks (decades, genres, an optional exact year) and a round length (5 / 10 / 20 / 30 songs). Each song is revealed through incrementally longer listening windows starting from a fraction of a second: the less you need to hear, the more the guess is worth. Success means the round feels fair (recognisable songs that truly match the chosen pool, no repeats) and tense (every extra second has a visible cost).

## Positioning
Unlike daily one-song puzzles, the player shapes the pool and the round length; songs are drawn live from the public iTunes catalogue, weighted toward each artist's best-known tracks.

## Constraints
- Static HTML/CSS/JS, no build step, no backend, no API keys; must open from the file system or any static host.
- Data source: iTunes Search API (rate-limited to roughly 20 requests per minute) and its 30-second previews.
- Must keep: pool selection (eras, genres, exact year) and round length selection.

## Voice
Informal Italian, playful but brief. Controls name their action.
