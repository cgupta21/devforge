/**
 * Lorem Ipsum Generator Tool
 * Generates configurable placeholder Latin dummy text in Plain Text, Markdown, or HTML formats.
 */

const LOREM_WORDS = [
  'lorem',
  'ipsum',
  'dolor',
  'sit',
  'amet',
  'consectetur',
  'adipiscing',
  'elit',
  'sed',
  'do',
  'eiusmod',
  'tempor',
  'incididunt',
  'ut',
  'labore',
  'et',
  'dolore',
  'magna',
  'aliqua',
  'enim',
  'ad',
  'minim',
  'veniam',
  'quis',
  'nostrud',
  'exercitation',
  'ullamco',
  'laboris',
  'nisi',
  'aliquip',
  'ex',
  'ea',
  'commodo',
  'consequat',
  'duis',
  'aute',
  'irure',
  'in',
  'reprehenderit',
  'voluptate',
  'velit',
  'esse',
  'cillum',
  'fugiat',
  'nulla',
  'pariatur',
  'excepteur',
  'sint',
  'occaecat',
  'cupidatat',
  'non',
  'proident',
  'sunt',
  'culpa',
  'qui',
  'officia',
  'deserunt',
  'mollit',
  'anim',
  'id',
  'est',
  'laborum',
  'architecto',
  'beatae',
  'vitae',
  'dicta',
  'explicabo',
  'nemo',
  'ipsam',
  'voluptatem',
  'quia',
  'voluptas',
];

export function generateSentence(minWords = 6, maxWords = 14) {
  const count =
    Math.floor(Math.random() * (maxWords - minWords + 1)) + minWords;
  const words = [];
  for (let i = 0; i < count; i++) {
    words.push(LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)]);
  }
  const sentence = words.join(' ');
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + '.';
}

export function generateParagraph(sentenceCount = 5) {
  const sentences = [];
  for (let i = 0; i < sentenceCount; i++) {
    sentences.push(generateSentence());
  }
  return sentences.join(' ');
}

export const loremIpsumTool = {
  id: 'lorem-ipsum',
  name: 'Lorem Ipsum Generator',
  category: 'Generators',
  symbol: '¶¶',
  desc: 'Generate placeholder dummy text in plain text, Markdown, or HTML format.',
  actions: ['Generate Text'],
  example: '3',
  options: [
    {
      id: 'unit',
      label: 'Generation Unit',
      type: 'select',
      choices: ['Paragraphs', 'Sentences', 'Words'],
      default: 'Paragraphs',
    },
    {
      id: 'format',
      label: 'Output Format',
      type: 'select',
      choices: ['Plain Text', 'Markdown', 'HTML'],
      default: 'Plain Text',
    },
    {
      id: 'count',
      label: 'Count',
      type: 'select',
      choices: ['1', '3', '5', '10'],
      default: '3',
    },
  ],
  run: (input, action = 'Generate Text', options = {}) => {
    let count = Number(options.count || 3);
    if (input && Number.isInteger(Number(input.trim()))) {
      count = Number(input.trim());
    }
    if (count < 1 || count > 500) {
      throw new Error('Count must be an integer between 1 and 500.');
    }

    const unit = options.unit || 'Paragraphs';
    const format = options.format || 'Plain Text';

    let items = [];

    if (unit === 'Words') {
      const words = [];
      for (let i = 0; i < count; i++) {
        words.push(LOREM_WORDS[i % LOREM_WORDS.length]);
      }
      return words.join(' ');
    }

    if (unit === 'Sentences') {
      for (let i = 0; i < count; i++) {
        items.push(generateSentence());
      }
      return items.join(' ');
    }

    // Paragraphs
    for (let i = 0; i < count; i++) {
      items.push(generateParagraph(4));
    }

    if (format === 'HTML') {
      return items.map((p) => `<p>${p}</p>`).join('\n\n');
    }

    if (format === 'Markdown') {
      return items.map((p) => `${p}`).join('\n\n');
    }

    return items.join('\n\n');
  },
};
