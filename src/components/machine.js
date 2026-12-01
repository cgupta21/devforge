/**
 * DevForge Enhanced Industrial Forging Machine Component
 * Connects machine animation states (idle, receiving, processing, completed, error, cancelled)
 * with precision SVG mechanical hammer, pistons, anvil geometry, sparks, and live data feeds.
 */

export function renderMachineHtml() {
  return `
<div class="machine idle" aria-label="DevForge Signature Mechanical Forging Engine">
  <div class="machine-top">
    <div class="machine-title">
      <span class="indicator-led"></span>
      <span class="unit-code">DEVFORGE / FORGE ENGINE</span>
    </div>
    <span class="machine-status"><i></i> READY</span>
  </div>
  <div class="machine-body">
    <!-- Input Feed Conveyor -->
    <div class="feed input-feed">
      <div class="feed-header">
        <span class="feed-step">01</span>
        <span class="feed-label">INPUT STREAM</span>
      </div>
      <div class="raw-data-carrier" title="Input data buffer">
        <span class="data-badge">{ raw }</span>
      </div>
      <div class="conveyor-rail" aria-hidden="true">
        <div class="rail-teeth"></div>
        <div class="rail-track"><div class="flow-cursor"></div></div>
      </div>
    </div>

    <!-- Forging Impact Chamber -->
    <div class="chamber" aria-hidden="true">
      <div class="chamber-rivets top-rivets" aria-hidden="true"><span class="rivet"></span><span class="rivet"></span><span class="rivet"></span><span class="rivet"></span><span class="rivet"></span></div>
      
      <!-- Hydraulic Piston Assembly -->
      <div class="hydraulic-housing">
        <div class="piston-shaft"></div>
        <div class="piston-collar"></div>
      </div>

      <!-- Precision Forging Hammer -->
      <div class="hammer-assembly">
        <div class="hammer-counterweight"></div>
        <div class="hammer-head">
          <span class="impact-face"></span>
        </div>
      </div>

      <!-- Impact Flash & Dynamic Crimson Sparks -->
      <div class="impact-flash"></div>
      <div class="spark-cluster">
        <span class="spark s1"></span>
        <span class="spark s2"></span>
        <span class="spark s3"></span>
        <span class="spark s4"></span>
        <span class="spark s5"></span>
        <span class="spark s6"></span>
      </div>

      <!-- Heavy Cast-Steel Anvil -->
      <div class="anvil-base">
        <svg viewBox="0 0 140 80" class="anvil-svg">
          <defs>
            <linearGradient id="anvilGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#404040"/>
              <stop offset="50%" stop-color="#262626"/>
              <stop offset="100%" stop-color="#141414"/>
            </linearGradient>
            <linearGradient id="hornGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#555"/>
              <stop offset="100%" stop-color="#2a2a2a"/>
            </linearGradient>
          </defs>
          <!-- Anvil Body -->
          <path d="M10 20 H130 L118 42 H84 V54 L122 74 H18 L46 54 V42 H10 Z" fill="url(#anvilGrad)" stroke="#525252" stroke-width="2.5" stroke-linejoin="round"/>
          <!-- Horn Detail -->
          <path d="M10 20 C2 23 2 35 12 38 L24 42 H10 Z" fill="url(#hornGrad)"/>
          <!-- Hardened Plate Highlight -->
          <line x1="26" y1="20" x2="128" y2="20" stroke="#d12f2f" stroke-width="3"/>
          <line x1="26" y1="23" x2="128" y2="23" stroke="#ff5555" stroke-width="1" opacity="0.6"/>
        </svg>
      </div>

      <div class="chamber-rivets bottom-rivets" aria-hidden="true"><span class="rivet"></span><span class="rivet"></span><span class="rivet"></span><span class="rivet"></span><span class="rivet"></span></div>
    </div>

    <!-- Output Feed Conveyor -->
    <div class="feed output-feed">
      <div class="feed-header">
        <span class="feed-step">02</span>
        <span class="feed-label">OUTPUT STREAM</span>
      </div>
      <div class="raw-data-carrier clean" title="Transformed data buffer">
        <span class="data-badge">&lt; clean /&gt;</span>
      </div>
      <div class="conveyor-rail" aria-hidden="true">
        <div class="rail-teeth"></div>
        <div class="rail-track"><div class="flow-cursor"></div></div>
      </div>
    </div>
  </div>
  <div class="machine-foot">
    <div class="status-stage stage-receive"><span class="step-num">STAGE 1</span> RECEIVE</div>
    <div class="status-stage stage-forge"><span class="step-num">STAGE 2</span> PRECISION FORGE</div>
    <div class="status-stage stage-output"><span class="step-num">STAGE 3</span> VERIFIED OUTPUT</div>
  </div>
</div>`;
}

export function updateMachineState(
  container,
  state,
  opType = 'processing',
  opDetail = null,
) {
  const machine = container.querySelector('.machine');
  if (!machine) return;

  const isDemo = machine.classList.contains('demo');
  machine.className =
    `machine ${state} op-${opType} ${isDemo ? 'demo' : ''}`.trim();

  const statusEl = machine.querySelector('.machine-status');
  if (statusEl) {
    statusEl.innerHTML = `<i></i> ${state.toUpperCase()}`;
  }

  // Update data carriers with operation-specific symbols
  const rawInputBadge = machine.querySelector(
    '.input-feed .raw-data-carrier .data-badge',
  );
  const rawOutputBadge = machine.querySelector(
    '.output-feed .raw-data-carrier .data-badge',
  );

  if (rawInputBadge && rawOutputBadge) {
    if (opDetail) {
      rawInputBadge.textContent = opDetail.inSymbol || '{ RAW }';
      rawOutputBadge.textContent = opDetail.outSymbol || '➔ { CLEAN }';
    } else if (opType === 'hashing') {
      rawInputBadge.textContent = 'TEXT ➔';
      rawOutputBadge.textContent = '➔ SHA-256';
    } else if (opType === 'encryption') {
      rawInputBadge.textContent = 'DATA ➔';
      rawOutputBadge.textContent = '➔ AES-GCM';
    } else if (opType === 'decryption') {
      rawInputBadge.textContent = 'CIPHER ➔';
      rawOutputBadge.textContent = '➔ PLAINTEXT';
    } else if (opType === 'signing') {
      rawInputBadge.textContent = 'MESSAGE ➔';
      rawOutputBadge.textContent = '➔ SIGNATURE';
    } else if (opType === 'verification') {
      rawInputBadge.textContent = 'TOKEN ➔';
      rawOutputBadge.textContent =
        state === 'error' ? '✖ INVALID' : '✔ VERIFIED';
    } else if (opType === 'generation') {
      rawInputBadge.textContent = 'CONFIG ➔';
      rawOutputBadge.textContent = '➔ GENERATED';
    } else if (opType === 'formatting') {
      rawInputBadge.textContent = '{ raw: data }';
      rawOutputBadge.textContent = '{\n  clean: data\n}';
    } else if (opType === 'validation') {
      rawInputBadge.textContent = '? VALIDATE';
      rawOutputBadge.textContent = state === 'error' ? '✖ REJECTED' : '✔ VALID';
    } else if (opType === 'minification') {
      rawInputBadge.textContent = '{ wide : data }';
      rawOutputBadge.textContent = '{compact}';
    } else if (opType === 'encoding') {
      rawInputBadge.textContent = 'PLAIN ➔';
      rawOutputBadge.textContent = '➔ ENCODED';
    } else if (opType === 'decoding') {
      rawInputBadge.textContent = 'ENCODED ➔';
      rawOutputBadge.textContent = '➔ DECODED';
    } else if (opType === 'conversion') {
      rawInputBadge.textContent = 'SOURCE ➔';
      rawOutputBadge.textContent = '➔ TARGET';
    } else if (opType === 'comparison') {
      rawInputBadge.textContent = 'A ⇄ B';
      rawOutputBadge.textContent = 'DIFF Δ';
    } else if (opType === 'inspection') {
      rawInputBadge.textContent = 'PAYLOAD ?';
      rawOutputBadge.textContent = 'METRICS ℹ';
    }
  }

  // Gracefully transition back to idle after completion flash
  if (machine._stateTimer) {
    clearTimeout(machine._stateTimer);
    machine._stateTimer = null;
  }
  if (state === 'completed') {
    machine._stateTimer = setTimeout(() => {
      machine._stateTimer = null;
      if (machine.isConnected && machine.classList.contains('completed')) {
        machine.classList.remove('completed');
        machine.classList.add('idle');
        if (statusEl) statusEl.innerHTML = '<i></i> READY';
      }
    }, 1800);
  }
}
