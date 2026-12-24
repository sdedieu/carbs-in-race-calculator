/** The items whose name has every searched word, singular or plural, the closest names first. */
export function searchByName<T extends { readonly name: string }>(
  items: ReadonlyArray<T>,
  search: string,
): ReadonlyArray<T> {
  const words = toWords(search);
  if (!words.length) return items;

  return items
    .filter(({ name }) => {
      const lowerCaseName = name.toLocaleLowerCase();
      const stems = toWords(name).map(stem);
      return words.every(
        (word) =>
          lowerCaseName.includes(word) || stems.some((nameStem) => nameStem.includes(stem(word))),
      );
    })
    .map((item) => ({ item, rank: rank(item.name, words.map(stem)) }))
    .sort((a, b) => a.rank - b.rank) // stable: keeps the given order within a rank
    .map(({ item }) => item);
}

function rank(name: string, searched: ReadonlyArray<string>): number {
  // What the food is, without its details: "dark chocolate" in "Dark chocolate, 70% cocoa, bar".
  const [head] = name.toLocaleLowerCase().split(/[,(]| with | without | filled /);
  const food = toWords(head).map(stem);
  const isIn = (words: ReadonlyArray<string>) => searched.every((word) => words.includes(word));

  if (isIn(food) && food.length === searched.length) return 0; // Egg, raw
  if (isIn(food.slice(-searched.length))) return 1; // Duck egg, raw
  if (isIn(food)) return 2; // Egg white, raw
  if (isIn(toWords(name).map(stem))) return 3; // Flan with eggs
  return 4; // Eggplant, raw
}

function toWords(text: string): ReadonlyArray<string> {
  return text
    .toLocaleLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** The same text for the singular and the plural of an English word. */
function stem(word: string): string {
  return word
    .replace(/(ies|ie|y)$/, 'i')
    .replace(/(o|sh|ch|x|ss)es$/, '$1')
    .replace(/s$/, '');
}
