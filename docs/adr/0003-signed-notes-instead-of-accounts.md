# 3. Signed notes instead of accounts

## The question

Two hundred people know the code of the hall. How do we make sure that only the speaker can write on their phones?

## Compared

| Way | For | Against |
| --- | --- | --- |
| Accounts | Well known | Nobody wants to make an account for one evening, and we would have to keep their data |
| A secret password for the hall, checked by the server | Simple | The server has to keep it, in each of its copies, and phones have to believe the server |
| Notes signed by the laptop, and a code made from its key | Nothing to keep. Phones check it themselves | The code has 16 letters |

## Decided

Signed notes. The laptop makes a pair of keys, and the code is the beginning of the SHA-256 of the public one. 16 letters out of 31 are about 79 bits, so nobody finds a second key with the same code. Most people scan the code, and those who type it get letters that cannot be mistaken for each other.

A helper gets a key of their own and a signature for one language. Their notes are marked, so they cannot pretend to be the speaker.
