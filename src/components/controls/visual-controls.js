/**
 * DevForge Reusable Visual Controls & Form Components
 * Industrial UI styling with accessible sliders, color pickers, number fields, and layer lists.
 */

/**
 * Creates an accessible range slider + number input pair.
 * @param {Object} config
 * @param {string} config.id
 * @param {string} config.label
 * @param {number} config.min
 * @param {number} config.max
 * @param {number} [config.step=1]
 * @param {number} config.value
 * @param {string} [config.unit='']
 * @param {Function} config.onChange
 * @returns {HTMLElement}
 */
export function createSliderControl({
  id,
  label,
  min,
  max,
  step = 1,
  value,
  unit = '',
  onChange,
}) {
  const wrapper = document.createElement('div');
  wrapper.className = 'visual-control slider-control';

  const labelEl = document.createElement('label');
  labelEl.htmlFor = `slider-${id}`;
  labelEl.innerHTML = `<span>${label}</span><span class="control-unit">${unit}</span>`;

  const inputRow = document.createElement('div');
  inputRow.className = 'slider-input-row';

  const range = document.createElement('input');
  range.type = 'range';
  range.id = `slider-${id}`;
  range.min = min;
  range.max = max;
  range.step = step;
  range.value = value;
  range.setAttribute('aria-label', `${label} slider`);

  const num = document.createElement('input');
  num.type = 'number';
  num.id = `num-${id}`;
  num.min = min;
  num.max = max;
  num.step = step;
  num.value = value;
  num.setAttribute('aria-label', `${label} numeric value`);

  range.addEventListener('input', () => {
    num.value = range.value;
    onChange(parseFloat(range.value));
  });

  num.addEventListener('input', () => {
    if (num.value !== '') {
      range.value = num.value;
      onChange(parseFloat(num.value));
    }
  });

  inputRow.append(range, num);
  wrapper.append(labelEl, inputRow);
  return wrapper;
}

/**
 * Creates an accessible color picker + hex input control.
 * @param {Object} config
 * @param {string} config.id
 * @param {string} config.label
 * @param {string} config.value - Hex color string
 * @param {Function} config.onChange
 * @returns {HTMLElement}
 */
export function createColorControl({ id, label, value, onChange }) {
  const wrapper = document.createElement('div');
  wrapper.className = 'visual-control color-control';

  const labelEl = document.createElement('label');
  labelEl.htmlFor = `color-${id}`;
  labelEl.textContent = label;

  const row = document.createElement('div');
  row.className = 'color-input-row';

  const picker = document.createElement('input');
  picker.type = 'color';
  picker.id = `color-${id}`;
  picker.value = value.slice(0, 7);
  picker.setAttribute('aria-label', `${label} color picker`);

  const hexInput = document.createElement('input');
  hexInput.type = 'text';
  hexInput.id = `hex-${id}`;
  hexInput.value = value;
  hexInput.spellcheck = false;
  hexInput.setAttribute('aria-label', `${label} hex value`);

  picker.addEventListener('input', () => {
    hexInput.value = picker.value;
    onChange(picker.value);
  });

  hexInput.addEventListener('input', () => {
    const val = hexInput.value.trim();
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(val)) {
      picker.value =
        val.length === 4
          ? `#${val[1]}${val[1]}${val[2]}${val[2]}${val[3]}${val[3]}`
          : val;
      onChange(val);
    }
  });

  row.append(picker, hexInput);
  wrapper.append(labelEl, row);
  return wrapper;
}

/**
 * Creates an accessible select dropdown control.
 * @param {Object} config
 * @param {string} config.id
 * @param {string} config.label
 * @param {Array<{value: string, label: string}>} config.options
 * @param {string} config.value
 * @param {Function} config.onChange
 * @returns {HTMLElement}
 */
export function createSelectControl({ id, label, options, value, onChange }) {
  const wrapper = document.createElement('div');
  wrapper.className = 'visual-control select-control';

  const labelEl = document.createElement('label');
  labelEl.htmlFor = `select-${id}`;
  labelEl.textContent = label;

  const select = document.createElement('select');
  select.id = `select-${id}`;
  for (const opt of options) {
    const optEl = document.createElement('option');
    optEl.value = opt.value;
    optEl.textContent = opt.label;
    if (opt.value === value) optEl.selected = true;
    select.appendChild(optEl);
  }

  select.addEventListener('change', () => onChange(select.value));
  wrapper.append(labelEl, select);
  return wrapper;
}
