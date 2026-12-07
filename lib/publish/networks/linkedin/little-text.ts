/* LinkedIn's post text is written in "little text format": a handful of
   characters have meaning there and must be escaped with a backslash to be
   shown as themselves, and a hashtag is written as a small template. Plain
   text sent unescaped loses its brackets and underscores, or is refused. */

const RESERVED = /[|{}@[\]()<>#\\*_~]/g
// A tag starts a word and is letters, digits or underscores in any script.
// Marks are included: in Tibetan and many other scripts the vowels are
// marks on a letter, and a tag must not be cut off at the first one.
const HASHTAG = /(^|\s)#([\p{L}\p{N}\p{M}_]+)/gu

const escape = (text: string) => text.replace(RESERVED, (character) => `\\${character}`)

/** A creator's plain text as LinkedIn's `commentary`. */
export function toLittleText(text: string) {
  let out = ""
  let last = 0
  for (const match of text.matchAll(HASHTAG)) {
    const start = match.index + match[1].length
    out += escape(text.slice(last, start)) + `{hashtag|\\#|${match[2]}}`
    last = start + 1 + match[2].length
  }
  return out + escape(text.slice(last))
}
