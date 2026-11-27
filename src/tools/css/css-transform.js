/**
 * CSS Transform Generator Tool
 * Interactive 2D and 3D transforms (translate, rotate, scale, skew, perspective, origin)
 * with order documentation and live element preview.
 */

export const DEFAULT_TRANSFORM_CONFIG = {
  translateX: '0px',
  translateY: '0px',
  translateZ: '0px',
  rotate: '0deg',
  rotateX: '0deg',
  rotateY: '0deg',
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  skewX: '0deg',
  skewY: '0deg',
  perspective: '1000px',
  transformOrigin: '50% 50%',
};

/**
 * Builds CSS transform declaration.
 * Note: CSS transform operations are multiplied from right to left in matrix space,
 * meaning written order directly determines geometric outcome.
 * @param {Object} config
 * @returns {{ transform: string, origin: string, fullCss: string }}
 */
export function buildTransformCss(config) {
  const parts = [];

  if (config.perspective && config.perspective !== 'none') {
    parts.push(`perspective(${config.perspective})`);
  }

  const tx =
    config.translateX && config.translateX !== '0px' ? config.translateX : null;
  const ty =
    config.translateY && config.translateY !== '0px' ? config.translateY : null;
  const tz =
    config.translateZ && config.translateZ !== '0px' ? config.translateZ : null;

  if (tx || ty || tz) {
    if (tz) {
      parts.push(`translate3d(${tx || '0px'}, ${ty || '0px'}, ${tz})`);
    } else {
      parts.push(`translate(${tx || '0px'}, ${ty || '0px'})`);
    }
  }

  if (config.rotate && config.rotate !== '0deg') {
    parts.push(`rotate(${config.rotate})`);
  }
  if (config.rotateX && config.rotateX !== '0deg') {
    parts.push(`rotateX(${config.rotateX})`);
  }
  if (config.rotateY && config.rotateY !== '0deg') {
    parts.push(`rotateY(${config.rotateY})`);
  }

  if (config.scale !== undefined && config.scale !== 1) {
    parts.push(`scale(${config.scale})`);
  } else if (
    (config.scaleX !== undefined && config.scaleX !== 1) ||
    (config.scaleY !== undefined && config.scaleY !== 1)
  ) {
    parts.push(
      `scale(${config.scaleX !== undefined ? config.scaleX : 1}, ${config.scaleY !== undefined ? config.scaleY : 1})`,
    );
  }

  if (config.skewX && config.skewX !== '0deg')
    parts.push(`skewX(${config.skewX})`);
  if (config.skewY && config.skewY !== '0deg')
    parts.push(`skewY(${config.skewY})`);

  const transform = parts.length > 0 ? parts.join(' ') : 'none';
  const origin = config.transformOrigin || '50% 50%';

  const fullCss = `.devforge-transformed {\n  transform: ${transform};\n  transform-origin: ${origin};\n  /* Note: Transform function order affects geometric matrix calculation */\n}`;

  return { transform, origin, fullCss };
}

export const cssTransformTool = {
  id: 'css-transform',
  name: 'CSS Transform Generator',
  category: 'CSS',
  symbol: '🔄',
  desc: 'Generate 2D and 3D CSS transforms (translate, rotate, scale, skew, perspective) with live preview.',
  actions: ['Generate CSS'],
  example: JSON.stringify(
    {
      perspective: '800px',
      rotateX: '15deg',
      rotateY: '-20deg',
      scale: 1.05,
      translateX: '10px',
      transformOrigin: 'center center',
    },
    null,
    2,
  ),
  options: [
    {
      id: 'outputStyle',
      label: 'Output Format',
      type: 'select',
      choices: ['transform property only', 'Full CSS class with origin'],
      default: 'Full CSS class with origin',
    },
  ],
  run: (input, action = 'Generate CSS', options = {}) => {
    let config = DEFAULT_TRANSFORM_CONFIG;
    if (input && input.trim()) {
      try {
        config = JSON.parse(input);
      } catch {
        throw new Error('Input must be a valid JSON transform configuration.');
      }
    }

    const { transform, fullCss } = buildTransformCss(config);
    if (options.outputStyle === 'transform property only') {
      return `transform: ${transform};`;
    }
    return fullCss;
  },
};
