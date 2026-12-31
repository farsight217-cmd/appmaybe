# NYC hide and seek (web version)

A phone web page that replaces the cards and the map. Players ask and answer questions in their own group chat.

- `docs/` is the whole website. No build step. GitHub Pages can serve it as is.
  - `cards.js`: every card's text, cost and count. Edit it here to change a card.
  - `questions.js`: every question and how its answer rules stations out.
  - `map.js` draws the map, `app.js` runs the screens, `data.js` is generated city data, `config.js` points at Supabase.
- `db/schema.sql`: the Supabase side (rooms, timers, deck). Phones can only call five functions, and seekers are never sent the hiders' station, cards or bonus minutes until the round ends.
- `data/build.py`: rebuilds `docs/data.js` from open data downloaded into `raw/`.
  - Lines `data.ny.gov/s692-irgq`, stations `data.ny.gov/39hk-dx4f`, and from `data.cityofnewyork.us`: boroughs `gthc-hcne`, parks `enfh-gkve`, firehouses `hc8x-tcnd`, museums `fn6f-htvy`, restaurants `43nn-pn8j`.
  - Run `python3 data/build.py stations.json sights.py`.
- `npm test` plays a full round with two phone-sized browsers against a local copy of the database.

Street tiles come from OpenStreetMap once you zoom in. That is fine for a small test, not for a busy app.
