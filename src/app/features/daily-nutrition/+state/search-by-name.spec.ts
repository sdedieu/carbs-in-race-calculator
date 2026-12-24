import { searchByName } from './search-by-name';

// Names of the food catalogue, in the alphabetical order the page gives them.
const FOODS = [
  'biscuit (cookie), with chocolate, prepacked',
  'cereal bar with chocolate',
  'cherry, raw',
  'chocolate cake, prepacked',
  'chocolate, dark 85%',
  'dark chocolate, 70% cocoa, bar',
  'duck egg, raw',
  'egg white, raw',
  'egg, hard-boiled',
  'egg, raw',
  'eggplant, raw',
  'flan with eggs, refrigerated',
  'peanut, roasted',
  'potato, boiled',
  'soybean, whole grain',
].map((name) => ({ name }));

const search = (text: string) => searchByName(FOODS, text).map(({ name }) => name);

describe('searchByName', () => {
  it.each(['egg', 'eggs', ' Eggs '])('puts plain eggs first for "%s"', (text) => {
    expect(search(text)).toEqual([
      'egg, hard-boiled',
      'egg, raw',
      'duck egg, raw',
      'egg white, raw',
      'flan with eggs, refrigerated',
      'eggplant, raw',
    ]);
  });

  it('puts plain chocolate before what contains some', () => {
    expect(search('chocolate')).toEqual([
      'chocolate, dark 85%',
      'dark chocolate, 70% cocoa, bar',
      'chocolate cake, prepacked',
      'biscuit (cookie), with chocolate, prepacked',
      'cereal bar with chocolate',
    ]);
  });

  it.each([
    ['chocolate 70', 'dark chocolate, 70% cocoa, bar'],
    ['boiled eggs', 'egg, hard-boiled'],
    ['potatoes', 'potato, boiled'],
    ['cherries', 'cherry, raw'],
    ['soy', 'soybean, whole grain'],
    ['nut', 'peanut, roasted'],
  ])('finds "%s"', (text, name) => {
    expect(search(text)).toEqual([name]);
  });

  it('keeps everything in order without a search', () => {
    expect(search(' ')).toEqual(FOODS.map(({ name }) => name));
  });
});
