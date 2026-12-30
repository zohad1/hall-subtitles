# Architecture

```mermaid
flowchart LR
  mic[Microphone] --> chrome[Speech recognition in Chrome]
  mic --> pauses[Pauses]
  chrome -->|listeners take turns| captions[Captions: calm lines]
  pauses --> captions
  captions --> own[Lines in the speaker's language]
  own --> machine[Translator in Chrome]
  own --> helper[A helper's phone]
  own & machine & helper -->|signed notes| server[Server]
  server -->|one stream for each phone| phones[Phones and the wall]
  server <-->|if there are more copies| bus[(Supabase Realtime)]
```

| Folder | What is in it |
| --- | --- |
| `packages/lines` | Makes calm lines from what a speech recognition says. It knows nothing about a browser |
| `packages/wire` | What goes over the internet: notes, their signatures, and the page that a phone keeps |
| `apps/api` | Passes notes on. It keeps the last page of each open hall in memory, and nothing on a disk |
| `apps/web` | The website. `features` has one folder for each page, `lib` has listening, translating, sending and following |
| `api/index.ts` | The same server as one function for Vercel |
| `lab` | Measurements |
| `docs/adr` | Decisions, with what they were compared with |

## The lines

| File | Task |
| --- | --- |
| `turns.ts` | Starts and stops listeners, so that no one of them gets old or deaf |
| `overlap.ts` | Two listeners heard the same seconds. Finds where the second one goes on |
| `pauses.ts` | Finds pauses, and learns how loud this hall is |
| `captions.ts` | Decides when a line is done |
| `names.ts` | Puts names right that are always heard wrong |

## A note

The laptop sends at most about one note each second and language, and each 6 seconds the last 20 lines together. A note has the code of the hall, a number that counts up, the time, and a signature.

- The code of a hall is made from its public key. So a phone that knows the code can check by itself that a note comes from this hall.
- A helper has a key of their own, and a signature from the hall: "this key may write Urdu". The hall can take it back.
- Notes older than two minutes are refused, so nobody can play an old talk again.

## The server

| Address | Task |
| --- | --- |
| `POST /api/halls/:code/notes` | Takes notes, checks them, and passes them on |
| `GET /api/halls/:code/stream?lang=ur` | A stream of server-sent events for one phone |
| `GET /api/health` | Whether it runs |

A stream ends after 280 seconds, because a function on Vercel may run for 300. The browser connects again by itself, and the server gives it the last page.

When a phone leaves, Vercel only tells the server with `supportsCancellation` in `vercel.json`, and it freezes a copy that has no visitors. So a copy first tells the others that its last phone is gone, and then ends the answer.

If nobody translates into a language yet, its readers get the speaker's own words.

## Rules

- A line that is done never changes, because people have read it.
- The secret key of a hall stays on the laptop. The secret key of a helper is only in the link for them, behind the `#`, which browsers do not send to a server.
- The server writes down neither codes nor words nor who asked.
- Where nobody and nothing translates, the phone says so and shows the original. It never pretends.
