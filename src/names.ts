// Player names: an animal (de-words only, so "Wijze Uil" reads right) and an adjective. Display only, never checked for uniqueness.
export const ANIMALS: [emoji: string, name: string][] = [
  ['🦉', 'Uil'], ['🦊', 'Vos'], ['🐻', 'Beer'], ['🐼', 'Panda'], ['🐨', 'Koala'], ['🐯', 'Tijger'],
  ['🦁', 'Leeuw'], ['🐸', 'Kikker'], ['🐵', 'Aap'], ['🐧', 'Pinguïn'], ['🐢', 'Schildpad'], ['🦔', 'Egel'],
  ['🦦', 'Otter'], ['🦫', 'Bever'], ['🐿️', 'Eekhoorn'], ['🦡', 'Das'], ['🐺', 'Wolf'], ['🦝', 'Wasbeer'],
  ['🐱', 'Kat'], ['🐶', 'Hond'], ['🐭', 'Muis'], ['🐹', 'Hamster'], ['🦒', 'Giraf'], ['🦓', 'Zebra'],
  ['🐘', 'Olifant'], ['🦏', 'Neushoorn'], ['🐪', 'Kameel'], ['🦙', 'Lama'], ['🦘', 'Kangoeroe'], ['🐮', 'Koe'],
  ['🐷', 'Big'], ['🐐', 'Geit'], ['🐓', 'Haan'], ['🦆', 'Eend'], ['🦢', 'Zwaan'], ['🦩', 'Flamingo'],
  ['🦚', 'Pauw'], ['🦜', 'Papegaai'], ['🦅', 'Arend'], ['🦇', 'Vleermuis'], ['🐝', 'Bij'], ['🦋', 'Vlinder'],
  ['🐌', 'Slak'], ['🐙', 'Octopus'], ['🦑', 'Inktvis'], ['🦀', 'Krab'], ['🦞', 'Kreeft'], ['🐳', 'Walvis'],
  ['🐬', 'Dolfijn'], ['🦭', 'Zeehond'], ['🦈', 'Haai'], ['🐡', 'Kogelvis'], ['🐊', 'Krokodil'], ['🦎', 'Hagedis'],
  ['🐍', 'Slang'], ['🐉', 'Draak'], ['🦄', 'Eenhoorn'], ['🐇', 'Haas'], ['🦬', 'Bizon'], ['🦥', 'Luiaard'],
  ['🦤', 'Dodo'], ['🦍', 'Gorilla'],
]

const ADJECTIVES = [
  'Wijze', 'Slimme', 'Snelle', 'Vrolijke', 'Dappere', 'Stille', 'Rustige', 'Vlugge', 'Sluwe', 'Kalme',
  'Nieuwsgierige', 'Geduldige', 'Scherpe', 'Listige', 'Moedige', 'Speelse', 'Knappe', 'Handige', 'Briljante', 'Gezellige',
  'Pientere', 'Eigenwijze', 'Dromerige', 'Grappige', 'Vriendelijke', 'Snuggere', 'Bijdehante', 'Opgewekte', 'Zonnige', 'Gouden',
]

const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)]

export function randomName() {
  const [emoji, animal] = pick(ANIMALS)
  return { name: `${pick(ADJECTIVES)} ${animal}`, emoji }
}

// Gravatar and Libravatar pictures for an e-mail address (SHA-256 of the trimmed, lower-case address); null when it has none
export async function findPhotos(email: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.trim().toLowerCase()))
  const hash = [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('')
  const urls = [`https://gravatar.com/avatar/${hash}?s=160&d=404`, `https://seccdn.libravatar.org/avatar/${hash}?s=160&d=404`]
  const found = await Promise.all(urls.map(url => new Promise<string | null>(done => {
    const img = new Image()
    img.onload = () => done(url)
    img.onerror = () => done(null)
    img.src = url
  })))
  return found.filter((u): u is string => !!u)
}
