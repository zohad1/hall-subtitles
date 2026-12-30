# 1. Listeners take turns

## The question

The speech recognition in Chrome costs nothing. But it was made for a sentence, not for an evening. After 40 to 55 seconds it can go silent without an error. How do we listen for an hour?

## Compared

| Way | For | Against |
| --- | --- | --- |
| One listener, started again when it ends | Simple | It does not always end. It only stops hearing |
| Stop it at each pause and start the next one | No words come twice | What is said while it starts is lost |
| Two that listen all the time | One helps out if the other is silent | On the recordings no better, and both get old at the same time |
| A paid service | Made for this, with full stops | Costs money for each minute, and needs a secret key |
| Taking turns, with three seconds in common | Nothing falls into a gap, and a deaf one is noticed | We have to find the words that both have heard |

## Decided

They take turns. The common words are found by laying both texts over each other, where words may differ, be missing or be too many. If a browser allows only one listener, there is a small gap instead.
