/**
 * DevForge Interactive CSV Data Table Component
 * Supports column headers, client-side sorting, global search filtering,
 * pagination, row count, and non-destructive filtered CSV download.
 */

import Papa from 'papaparse';
import { downloadFile } from '../core/file-utils.js';

export function renderDataTable(container, rawCsvText, selectedDelimiter = '') {
  const delimiter =
    selectedDelimiter === 'Tab'
      ? '\t'
      : selectedDelimiter === 'Auto'
        ? ''
        : selectedDelimiter;
  let parsed = Papa.parse(rawCsvText, {
    delimiter,
    header: true,
    skipEmptyLines: true,
  });

  const originalData = parsed.data || [];
  const columns =
    parsed.meta.fields || (originalData[0] ? Object.keys(originalData[0]) : []);

  let filteredData = [...originalData];
  let sortColumn = null;
  let sortAsc = true;
  let currentPage = 1;
  const pageSize = 25;

  container.innerHTML = `
    <div class="data-table-toolbar">
      <input type="text" id="dt-search" placeholder="Search rows in table…" aria-label="Search data table">
      <div class="dt-info">
        <span id="dt-count">${originalData.length} rows</span>
        <span id="dt-column-count">${columns.length} columns</span>
        <button id="dt-export" class="primary">Export Filtered CSV</button>
      </div>
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr id="dt-head"></tr></thead>
        <tbody id="dt-body"></tbody>
      </table>
    </div>
    <div class="dt-pagination">
      <button id="dt-prev" class="ghost">← Prev</button>
      <span id="dt-page-info">Page 1</span>
      <button id="dt-next" class="ghost">Next →</button>
    </div>
  `;

  const headRow = container.querySelector('#dt-head');
  const bodyEl = container.querySelector('#dt-body');
  const searchInput = container.querySelector('#dt-search');
  const countEl = container.querySelector('#dt-count');
  const pageInfoEl = container.querySelector('#dt-page-info');
  const prevBtn = container.querySelector('#dt-prev');
  const nextBtn = container.querySelector('#dt-next');
  const exportBtn = container.querySelector('#dt-export');

  function renderHeaders() {
    headRow.innerHTML = '';
    for (const col of columns) {
      const th = document.createElement('th');
      th.textContent = col;
      if (sortColumn === col) {
        th.classList.add(sortAsc ? 'sorted-asc' : 'sorted-desc');
        th.textContent += sortAsc ? ' ▲' : ' ▼';
      }
      th.onclick = () => {
        if (sortColumn === col) {
          sortAsc = !sortAsc;
        } else {
          sortColumn = col;
          sortAsc = true;
        }
        applySort();
        renderTable();
      };
      headRow.appendChild(th);
    }
  }

  function applySort() {
    if (!sortColumn) return;
    filteredData.sort((a, b) => {
      const valA = String(a[sortColumn] ?? '');
      const valB = String(b[sortColumn] ?? '');
      return sortAsc
        ? valA.localeCompare(valB, undefined, { numeric: true })
        : valB.localeCompare(valA, undefined, { numeric: true });
    });
  }

  function renderTable() {
    renderHeaders();

    const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;

    const startIdx = (currentPage - 1) * pageSize;
    const pageRows = filteredData.slice(startIdx, startIdx + pageSize);

    bodyEl.innerHTML = '';
    for (const row of pageRows) {
      const tr = document.createElement('tr');
      for (const col of columns) {
        const td = document.createElement('td');
        td.textContent = String(row[col] ?? '');
        tr.appendChild(td);
      }
      bodyEl.appendChild(tr);
    }

    countEl.textContent = `${filteredData.length} of ${originalData.length} rows`;
    pageInfoEl.textContent = `Page ${currentPage} of ${totalPages}`;
    prevBtn.disabled = currentPage <= 1;
    nextBtn.disabled = currentPage >= totalPages;
  }

  searchInput.oninput = () => {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) {
      filteredData = [...originalData];
    } else {
      filteredData = originalData.filter((row) =>
        columns.some((col) =>
          String(row[col] ?? '')
            .toLowerCase()
            .includes(q),
        ),
      );
    }
    applySort();
    currentPage = 1;
    renderTable();
  };

  prevBtn.onclick = () => {
    if (currentPage > 1) {
      currentPage--;
      renderTable();
    }
  };

  nextBtn.onclick = () => {
    const totalPages = Math.ceil(filteredData.length / pageSize);
    if (currentPage < totalPages) {
      currentPage++;
      renderTable();
    }
  };

  exportBtn.onclick = () => {
    const csvStr = Papa.unparse(filteredData, {
      delimiter: parsed.meta.delimiter || ',',
    });
    // Export preserves the table's raw values for data fidelity. Formula-like
    // cells are not spreadsheet-sanitized here; users importing into spreadsheet
    // software should review untrusted data.
    downloadFile('devforge-filtered.csv', csvStr, 'text/csv');
  };

  renderTable();
}
