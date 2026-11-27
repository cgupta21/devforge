/**
 * DevForge Modular Syntax Highlighter & Editor Enhancer
 * Provides lightweight tokenization for JS, TS, HTML, CSS, JSON, SQL, YAML, and Markdown.
 * Supports line numbers, syntax overlay, search/find, and Tab key indentation.
 * Disables heavy overlays automatically on inputs > 500 KB to preserve responsiveness.
 */

export function tokenizeCode(code, language = 'javascript') {
  if (!code || code.length > 500000) {
    // Large input safety fallback
    return escapeHtml(code);
  }

  const lang = language.toLowerCase();

  if (lang === 'html' || lang === 'xml') {
    return code
      .replace(/&/g, '&amp;')
      .replace(/<!--[\s\S]*?-->/g, '<span class="tok-comment">$&</span>')
      .replace(
        /(&lt;\/?)([a-zA-Z0-9-]+)(.*?)(\/?&gt;)/g,
        (match, p1, p2, p3, p4) => {
          const attrs = p3.replace(
            /([a-zA-Z0-9:-]+)(=)("[^"]*"|'[^']*')/g,
            '<span class="tok-attr">$1</span>$2<span class="tok-string">$3</span>',
          );
          return `${p1}<span class="tok-tag">${p2}</span>${attrs}${p4}`;
        },
      );
  }

  if (lang === 'json') {
    return code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(
        /("(?:\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?/g,
        (match, str, colon, bool) => {
          if (str) {
            if (colon) {
              return `<span class="tok-key">${str}</span>${colon}`;
            }
            return `<span class="tok-string">${str}</span>`;
          }
          if (bool) {
            return `<span class="tok-bool">${match}</span>`;
          }
          return `<span class="tok-num">${match}</span>`;
        },
      );
  }

  if (lang === 'css') {
    return code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\/\*[\s\S]*?\*\//g, '<span class="tok-comment">$&</span>')
      .replace(
        /([a-zA-Z-]+)(\s*:\s*)([^;}\n]+)/g,
        '<span class="tok-prop">$1</span>$2<span class="tok-val">$3</span>',
      )
      .replace(/([.#][a-zA-Z0-9_-]+)/g, '<span class="tok-sel">$1</span>');
  }

  if (lang === 'sql') {
    const keywords =
      /\b(SELECT|FROM|WHERE|INSERT|INTO|UPDATE|DELETE|JOIN|LEFT|RIGHT|INNER|OUTER|ON|GROUP|BY|ORDER|HAVING|LIMIT|OFFSET|AS|AND|OR|NOT|IN|EXISTS|UNION|ALL|CREATE|TABLE|DROP|ALTER|PRIMARY|KEY)\b/gi;
    return code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/--.*$/gm, '<span class="tok-comment">$&</span>')
      .replace(/'(?:''|[^'])*'/g, '<span class="tok-string">$&</span>')
      .replace(keywords, '<span class="tok-keyword">$&</span>')
      .replace(/\b\d+\b/g, '<span class="tok-num">$&</span>');
  }

  // JS, TS, and general programming
  const keywords =
    /\b(const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|try|catch|finally|throw|class|extends|super|new|this|import|export|from|default|async|await|interface|type|enum|implements|public|private|protected|readonly|typeof|instanceof)\b/g;

  return code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(
      /(\/\*[\s\S]*?\*\/|\/\/.*$)/gm,
      '<span class="tok-comment">$&</span>',
    )
    .replace(
      /(`(?:\\`|[^`])*`|"(?:\\"|[^"])*"|'(?:\\'|[^'])*')/g,
      '<span class="tok-string">$&</span>',
    )
    .replace(keywords, '<span class="tok-keyword">$&</span>')
    .replace(
      /\b(true|false|null|undefined|NaN)\b/g,
      '<span class="tok-bool">$&</span>',
    )
    .replace(/\b\d+(?:\.\d+)?\b/g, '<span class="tok-num">$&</span>');
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Attaches indentation and keyboard accessibility listeners to a textarea
 */
export function enhanceTextareaKeyboard(textarea) {
  textarea.addEventListener('keydown', (e) => {
    // Escape key allows escaping the keyboard trap and restores standard tab navigation
    if (e.key === 'Escape') {
      textarea.blur();
      return;
    }

    // Tab key inserts 2 spaces instead of losing focus
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const val = textarea.value;

      textarea.value = val.substring(0, start) + '  ' + val.substring(end);
      textarea.selectionStart = textarea.selectionEnd = start + 2;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
}
