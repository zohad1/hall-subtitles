# How it works, and what it cannot do

## From a voice to calm lines

Chrome writes down what it hears, for free. But it gives one long text without full stops that changes all the time, and after 40 to 55 seconds it can go silent without saying so. Nobody can read that along.

So listeners take turns. After about 15 seconds, at the next pause, a second one begins, and both listen for three seconds. The program finds where the second text goes on from the first, although both have made different mistakes. If somebody speaks and no word comes for four seconds, the listener is replaced.

At the same time the page measures how loud it is and learns what "quiet" means in this hall. A line is done at a pause, when its last words have arrived. That takes 0.5 to 0.8 seconds. People who never breathe get a new line after 22 words at the latest.

## Into another language

There are two ways, and the speaker sees for each language which one is used:

- **The laptop.** Chrome has a translator that runs on the computer itself. It downloads a language once, after a click. By Chrome's list it knows 38 languages, but not Urdu, Pashto, Punjabi, Persian or Sindhi.
- **A helper.** Somebody who speaks both languages scans a second code. They hear the speaker, and say it again in their language into their own phone, or type it.

## What we measured

A made-up talk, spoken by a voice from Windows and heard by the real speech recognition of Chrome. `npm run measure` counts it again from the recordings:

| Recording | Words found | Wrong or twice |
| --- | --- | --- |
| One listener alone | 69 of 87 | 2 |
| Two listeners | 68 of 115 | 4 |
| Taking turns | 96 of 165 | 5 |
| The whole program, first run | 97 of 169 | 8 |
| The whole program, second run | 106 of 157 | 13 |

**So a third or more of the words are missing.** This is the weakest part. Most of them were missing in what Chrome gave us already. We do not know how much of it is due to the artificial voice, or to several recordings that ran at the same time. The rules were also made with these recordings, so they are no independent test. Try it with your own voice and your microphone before you use it in front of people.

The server on a laptop, 40 lines:

| Phones | Arrived | Half within | 99 of 100 within |
| --- | --- | --- | --- |
| 200 | 8,000 of 8,000 | 7 ms | 23 ms |
| 900 | 36,000 of 36,000 | 21 ms | 50 ms |

On the real website, with everything on Vercel and Supabase, 20 lines went from one laptop and back to 200 connections on it: all 4,000 arrived, half within 0.2 seconds and 95 of 100 within 0.8. If the speaker and a phone are at different copies of the server, Supabase needs about 0.2 seconds between them.

## Free limits

In a minute of talk, one phone got 47 KB, which is 2.7 MB in an hour. These are the free limits for a month, and what an hour with 200 phones in one language needs. Each language that is translated adds notes, but not data for each phone.

| Free each month | An hour needs about | So it is enough for about |
| --- | --- | --- |
| [Vercel](https://vercel.com/docs/plans/hobby): 10 GB from functions | 540 MB | 18 hours |
| [Vercel](https://vercel.com/docs/functions/usage-and-pricing): 360 GB-hours of memory | 2 for each copy of the server | 180 hours, if one copy is enough |
| Vercel: 4 hours of computing | 90 seconds, measured on a laptop | 160 hours |
| Vercel: 1 million requests | 7,400 | 135 hours |
| Supabase: 2 million messages | 4,800 for each copy of the server, and once more for sending | 100 hours with three copies |

A free project on Supabase is also paused after a week in which nobody uses it, and has to be woken up in the dashboard. Without it, phones that land at another copy of the server than the speaker get no lines.

The hours are worked out, not tried. If a free limit is reached, the website stops until the next month. It does not cost anything.

## What it cannot do

- **No real speaker, hall or audience has used it yet.** Phones were only copies of Chrome on a laptop.
- **The quality of the translations was not tested.** In our tests a pretended translator stood in for the one in Chrome.
- **Hearing Urdu and Pashto was not tested** either, and nobody who speaks them has read the page yet. The same is true for the words on the phone in Arabic, Hindi, Spanish, French and German.
- The speaker needs a computer with Chrome. Other browsers can read along, but not listen.
- **The sound goes to Google**, because Chrome sends it there. Tell your audience, and do not use it for secrets.
- The words are signed, but not secret: whoever has the code can read along, and the server sees them.
- A machine makes mistakes, most of all with names and numbers. For a doctor, a court or a contract you need an interpreter.
- One person speaks at a time. It does not say who is speaking.
- It needs internet, on the laptop and on the phones.
