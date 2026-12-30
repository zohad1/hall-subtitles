# 2. A finished line never changes

## The question

The recognition corrects itself all the time: "two hundred and" becomes "240". Should the phones show that?

## Compared

| Way | For | Against |
| --- | --- | --- |
| Show each change at once | Fastest | The text jumps while people read it, and a translator would begin again each time |
| Show a line only when it is finished | Calm | Several seconds of nothing, and the reader thinks it is broken |
| Show the open line, and freeze it when it is done | Fast and calm | Late corrections are lost |

## Decided

The last way. The open line is shown on the phones that read the speaker's own language. Translators only get finished lines.

A line is done at a pause, 0.9 seconds after the pause began, because that is how long the last words need. If the text of the recognition changes behind this point, the program looks for the last finished words in it and goes on from there. Recordings of the real recognition are part of the tests, because it does things that nobody would make up: for a moment it shows only the end of its text, and sometimes it forgets the beginning.
