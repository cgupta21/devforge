/**
 * DevForge Background Web Worker
 * Dynamically loads and runs tools on demand without bundling all 100 modules into worker entry.
 */

import { loadToolById } from './core/tool-loader.js';

self.onmessage = async ({
  data: { id, input, action, indent, options, secondaryInput },
}) => {
  try {
    const targetTool = await loadToolById(id);
    const effectiveOptions = options !== undefined ? options : indent;
    const result = await targetTool.run(
      input,
      action,
      secondaryInput !== undefined ? secondaryInput : effectiveOptions,
      effectiveOptions,
    );
    self.postMessage({ result });
  } catch (error) {
    self.postMessage({ error: error.message || 'Worker processing failed' });
  }
};
