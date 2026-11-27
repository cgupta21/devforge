/**
 * Text Statistics Tool
 * Analyzes text for character, Unicode code point, grapheme cluster, word, line,
 * paragraph, and UTF-8 byte counts with reading and speaking time estimates.
 */

import { formatBytes } from '../../core/file-utils.js';

export const textStatsTool = {
  id: 'text-stats',
  name: 'Text Statistics',
  category: 'Text',
  symbol: '123#',
  desc: 'Calculate characters, grapheme clusters, words, lines, paragraphs, and reading time estimates.',
  actions: ['Analyze Text'],
  example: `DevForge is an industrial-grade developer utility platform.\nIt operates entirely inside the user's web browser, ensuring 100% data privacy.\n\nWith over 50 utilities spanning JSON formatting, cryptography, networking, and conversions, DevForge equips engineers to transform and build with speed.`,
  options: [],
  run: (input) => {
    if (!input || !input.trim()) {
      throw new Error('Input is empty. Enter text to analyze.');
    }

    const charCount = input.length;
    const byteCount = new TextEncoder().encode(input).length;

    // Unicode Code Points
    const codePointCount = [...input].length;

    // Grapheme Clusters
    let graphemeCount = codePointCount;
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      const segmenter = new Intl.Segmenter(undefined, {
        granularity: 'grapheme',
      });
      graphemeCount = [...segmenter.segment(input)].length;
    }

    // Lines & Paragraphs
    const lines = input.split('\n');
    const lineCount = lines.length;
    const paragraphs = input
      .split(/\n\s*\n/)
      .filter((p) => p.trim().length > 0);
    const paragraphCount = paragraphs.length;

    // Words
    const words = input.match(/[\p{L}\p{N}'-]+/gu) || [];
    const wordCount = words.length;

    // Reading & Speaking Estimates (Estimated standard rates: 200 wpm reading, 130 wpm speaking)
    const readMinutes = wordCount > 0 ? (wordCount / 200).toFixed(1) : '0.0';
    const speakMinutes = wordCount > 0 ? (wordCount / 130).toFixed(1) : '0.0';

    // Word frequency (Top 10)
    const freqMap = new Map();
    for (const w of words) {
      const lower = w.toLowerCase();
      freqMap.set(lower, (freqMap.get(lower) || 0) + 1);
    }
    const topWords = [...freqMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word, occurrences]) => ({ word, occurrences }));

    const stats = {
      counts: {
        characters: charCount,
        unicodeCodePoints: codePointCount,
        graphemeClusters: graphemeCount,
        words: wordCount,
        lines: lineCount,
        paragraphs: paragraphCount,
        utf8Bytes: byteCount,
        formattedSize: formatBytes(byteCount),
      },
      estimates: {
        readingTime: `${readMinutes} min (estimated at ~200 wpm)`,
        speakingTime: `${speakMinutes} min (estimated at ~130 wpm)`,
        disclaimer: 'Reading and speaking times are heuristic approximations.',
      },
      topWordFrequency: topWords,
    };

    return JSON.stringify(stats, null, 2);
  },
};
