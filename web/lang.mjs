// The words of the page's language. English is whole, so a file or a word that is missing is said in English.
import en from './words.mjs'
export const LANG = globalThis.document?.documentElement.lang || 'en'
/** For dates and numbers. Spanish is written as in the US, Portuguese as in Brazil. */
export const LOCALE = { es: 'es-US', pt: 'pt-BR' }[LANG] ?? LANG
export const filled = (base, other) => Object.fromEntries(Object.entries(base).map(([k, v]) => [k, typeof v === 'object' ? filled(v, other?.[k]) : typeof other?.[k] === typeof v ? other[k] : v]))
export async function wordsFor(lang) {
  if (lang === 'en') return en
  try { return filled(en, (await import(`./words.${lang}.mjs`)).default) } catch { return en }
}
export default await wordsFor(LANG) // nothing is drawn before the words are here
