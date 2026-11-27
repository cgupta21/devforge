/**
 * CSS Animation Generator Tool
 * Multi-step CSS keyframe and animation property generator with play/pause/reset,
 * duration, timing-function, direction, fill-mode, iteration-count, and reduced-motion support.
 */

export const ANIMATION_PRESETS = [
  {
    name: 'Industrial Hammer Strike',
    duration: '0.8s',
    timing: 'cubic-bezier(0.25, 1, 0.5, 1)',
    iteration: 'infinite',
    keyframes: [
      { step: 0, transform: 'translateY(-20px) rotate(-15deg)', opacity: 1 },
      { step: 35, transform: 'translateY(0) rotate(0deg)', opacity: 1 },
      { step: 50, transform: 'translateY(-4px) rotate(-2deg)', opacity: 1 },
      { step: 100, transform: 'translateY(-20px) rotate(-15deg)', opacity: 1 },
    ],
  },
  {
    name: 'DevForge Heartbeat Pulse',
    duration: '1.2s',
    timing: 'ease-in-out',
    iteration: 'infinite',
    keyframes: [
      { step: 0, transform: 'scale(1)', opacity: 1 },
      { step: 14, transform: 'scale(1.15)', opacity: 1 },
      { step: 28, transform: 'scale(1)', opacity: 1 },
      { step: 42, transform: 'scale(1.15)', opacity: 1 },
      { step: 70, transform: 'scale(1)', opacity: 1 },
    ],
  },
  {
    name: 'Molten Glow Flicker',
    duration: '1.5s',
    timing: 'linear',
    iteration: 'infinite',
    keyframes: [
      { step: 0, opacity: 0.9, filter: 'drop-shadow(0 0 4px #D12F2F)' },
      { step: 50, opacity: 1, filter: 'drop-shadow(0 0 16px #D12F2F)' },
      { step: 100, opacity: 0.9, filter: 'drop-shadow(0 0 4px #D12F2F)' },
    ],
  },
];

/**
 * Builds CSS @keyframes rule and animation shorthand declaration.
 * @param {Object} config
 * @returns {{ keyframesCss: string, animationCss: string, fullCss: string }}
 */
export function buildAnimationCss(config) {
  const name = (config.name || 'devforge-anim')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-');
  const duration = config.duration || '1s';
  const timing = config.timing || 'ease-in-out';
  const delay = config.delay || '0s';
  const iteration = config.iteration || 'infinite';
  const direction = config.direction || 'normal';
  const fillMode = config.fillMode || 'both';

  const keyframes = config.keyframes || ANIMATION_PRESETS[0].keyframes;

  const kfBlocks = keyframes.map((kf) => {
    const props = [];
    if (kf.transform) props.push(`    transform: ${kf.transform};`);
    if (kf.opacity !== undefined) props.push(`    opacity: ${kf.opacity};`);
    if (kf.filter) props.push(`    filter: ${kf.filter};`);
    return `  ${kf.step}% {\n${props.join('\n')}\n  }`;
  });

  const keyframesCss = `@keyframes ${name} {\n${kfBlocks.join('\n')}\n}`;
  const animationProp = `animation: ${name} ${duration} ${timing} ${delay} ${iteration} ${direction} ${fillMode};`;

  const fullCss = `${keyframesCss}\n\n.animated-element {\n  ${animationProp}\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .animated-element {\n    animation: none;\n  }\n}`;

  return { keyframesCss, animationCss: animationProp, fullCss };
}

export const cssAnimationTool = {
  id: 'css-animation',
  name: 'CSS Animation Generator',
  category: 'CSS',
  symbol: '🎬',
  desc: 'Design custom CSS @keyframes animations with duration, timing functions, reduced-motion media query, and live preview.',
  actions: ['Generate CSS'],
  example: JSON.stringify(ANIMATION_PRESETS[0], null, 2),
  options: [
    {
      id: 'outputRule',
      label: 'Output Format',
      type: 'select',
      choices: [
        'Full Rule with Reduced-Motion',
        'Keyframes Only',
        'animation property only',
      ],
      default: 'Full Rule with Reduced-Motion',
    },
  ],
  run: (input, action = 'Generate CSS', options = {}) => {
    let config = ANIMATION_PRESETS[0];
    if (input && input.trim()) {
      try {
        config = JSON.parse(input);
      } catch {
        throw new Error('Input must be a valid JSON animation configuration.');
      }
    }

    const { keyframesCss, animationCss, fullCss } = buildAnimationCss(config);
    const fmt = options.outputRule || 'Full Rule with Reduced-Motion';

    if (fmt === 'Keyframes Only') return keyframesCss;
    if (fmt === 'animation property only') return animationCss;
    return fullCss;
  },
};
