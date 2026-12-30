# Hall Subtitles

[![CI](https://github.com/zohad1/hall-subtitles/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zohad1/hall-subtitles/actions/workflows/ci.yml)

**Try it: [hall-subtitles.vercel.app](https://hall-subtitles.vercel.app)**

**One speaks, everybody reads.** Live subtitles for a school evening, a wedding, a mosque, a church or a conference. People scan a code and read along on their own phone, in their own language. No app, no account, and nothing to pay.

![The start page: one line on the stage, and in the seats phones with the same line in other languages](docs/images/home.webp)

- **A laptop with Chrome is enough.** It listens, and makes calm lines that never change once you have read them.
- **Two ways into another language.** The laptop translates into 38 languages by itself. For Urdu, Pashto and others, somebody in the hall who speaks both helps with their own phone.
- **The speaker sees who needs what.** Each phone is a lit seat, sorted by language.
- **Good to read.** Larger letters, dark or bright, from right to left where it belongs, or read aloud by the phone.
- **Nobody else can write on the phones.** Each line is signed, and each phone checks it.
- **Late, or the internet was gone?** The page catches up by itself.
- **Afterwards**, keep the talk as text or as subtitles for a video.

![The speaker's laptop, a phone that reads in Urdu, and the phone of a helper](docs/images/talk.webp)

## How good it is

| What | Result |
| --- | --- |
| From the end of a sentence to the phone | About 1 second |
| Words of a test talk that arrived | 62% and 68%, in two runs |
| A line to 200 connections on the real website | All arrived, half within 0.2 seconds, 95 of 100 within 0.8 |

The test talk was spoken by a computer voice into the real speech recognition of Chrome. **A third of the words were missing**, most of them already in what Chrome gave us.

**No real speaker, hall or audience has used it yet**, and we have not tested how good the translations are. Try it with your voice and your microphone first. [How it works](docs/how-it-works.md) says what it cannot do.

Chrome sends the sound to Google to turn it into words. Tell your audience, and do not use it for secrets.

## Run it

You need Node 24 and Chrome.

```bash
npm install
npm run api
npm run dev
```

`api` and `dev` each need their own terminal. On your own computer only that computer can open the page. Phones need it on the internet.

| Command | What it does |
| --- | --- |
| `npm test` | Tests of the lines, the signatures and the server |
| `npm run test:e2e` | A whole evening in Chrome: speaker, readers, a helper and the wall. Build it first |
| `npm run measure` | The words that arrive, and the time to 200 phones |
| `npm run lint` and `npm run typecheck` | Checks the code |

## Deploy

One project on Vercel in the free plan: the website as files, and the server as one function. Vercel may run several copies of the server, and a free project on Supabase connects them. It needs no tables.

| Setting | What it is for |
| --- | --- |
| `SUPABASE_URL` | The address of the project |
| `SUPABASE_KEY` | Its publishable key. Only the server uses it |
| `REQUESTS_PER_MINUTE` | How often one address may ask, 1500 if it is empty. All phones in one Wi-Fi have the same address |
| `STREAM_SECONDS` | How long a phone stays connected at once, 280 if it is empty |

[Free limits](docs/how-it-works.md#free-limits) shows for how many hours the free plans are enough.

## More

- [How it works, and what it cannot do](docs/how-it-works.md)
- [Architecture](docs/architecture.md)
- [Design](docs/design.md)
- [Decisions](docs/adr)

MIT licence.
