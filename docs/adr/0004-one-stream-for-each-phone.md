# 4. One stream for each phone

## The question

One line has to reach hundreds of phones, within a second, for free.

## Compared

| Way | For | Against |
| --- | --- | --- |
| Phones ask again and again | Works everywhere | 200 phones that ask each second are 720,000 requests in an hour, and the free plan has a million a month |
| Phones connect to Supabase Realtime | No server of our own | The free plan has 200 connections, and 100 messages a second, where each receiver counts. 200 phones are too many |
| Phones connect to each other | No server at all | Many networks do not allow it |
| WebSockets to our server | Fast in both directions | Phones only listen, and we would have to write the reconnecting ourselves |
| Server-sent events from our server | Plain HTTP. The browser connects again by itself | A stream may be open for five minutes at most on Vercel |

## Decided

Server-sent events. A stream ends after 280 seconds, a little different for each phone so that they do not all come back at once. The page does not show it.

Vercel can run more than one copy of the server, and then the laptop and a phone may be at different ones. Supabase Realtime connects these copies. It carries each note once for each copy and not once for each phone, so the free plan is enough. As notes are signed, it does not have to be trusted.
