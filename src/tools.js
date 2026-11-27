/**
 * DevForge Tools Interface
 * Re-exports the central tool registry for seamless backward compatibility
 * with tests, workers, and legacy scripts.
 */

import { allTools } from './core/tool-registry.js';

export const tools = allTools;
