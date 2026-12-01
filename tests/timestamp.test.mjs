/**
 * Unix Timestamp Tool Regression Tests
 *
 * Independent, hand-computed fixtures for the timestamp tool. These lock in
 * deterministic UTC interpretation of timezone-less date-times (the documented
 * explicit-timezone contract), exact integer arithmetic for negatives and
 * fractional flooring, and the microsecond/nanosecond sub-millisecond limits.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timestampTool } from '../src/tools/legacy/timestamp.js';

const toIso = (input, inputUnit = 'Auto') =>
  timestampTool.run(input, 'To ISO', { inputUnit });
const toUnix = (input, outputUnit = 'Seconds') =>
  timestampTool.run(input, 'To Unix', { outputUnit });

test('Unix Timestamp interprets timezone-less date-times as UTC deterministically', () => {
  // 2024-06-01T12:00:00Z is independently 1717243200 seconds.
  const withZ = toUnix('2024-06-01T12:00:00Z');
  const noTz = toUnix('2024-06-01T12:00:00');
  const spaceSep = toUnix('2024-06-01 12:00:00');
  assert.equal(withZ, '1717243200');
  assert.equal(noTz, withZ, 'no-timezone datetime must equal the UTC value');
  assert.equal(spaceSep, withZ, 'space separator must equal the UTC value');
  // Date-only form remains UTC midnight.
  assert.equal(toUnix('2024-06-01'), '1717200000');
});

test('Unix Timestamp uses exact integer arithmetic and floors sub-millisecond units', () => {
  // Epoch and negatives.
  assert.equal(toIso('0', 'Seconds'), '1970-01-01T00:00:00.000Z');
  assert.equal(toIso('-1', 'Seconds'), '1969-12-31T23:59:59.000Z');
  assert.equal(toUnix('1969-12-31T23:59:59.000Z'), '-1');
  // Fractional seconds floor toward negative infinity, matching integer floorDiv.
  assert.equal(toIso('0.5', 'Seconds'), '1970-01-01T00:00:00.500Z');
  assert.equal(toIso('-0.5', 'Seconds'), '1969-12-31T23:59:59.500Z');
  // Microsecond and nanosecond inputs scale from millisecond precision.
  assert.equal(toIso('1000000', 'Microseconds'), '1970-01-01T00:00:01.000Z');
  assert.equal(toIso('1000000000', 'Nanoseconds'), '1970-01-01T00:00:01.000Z');
  // Sub-millisecond remainder is floored, never rounded up.
  assert.equal(toIso('1500', 'Microseconds'), '1970-01-01T00:00:00.001Z');
  assert.equal(toIso('1500000', 'Nanoseconds'), '1970-01-01T00:00:00.001Z');
});

test('Unix Timestamp rejects invalid and out-of-range input', () => {
  assert.throws(() => toIso('not-a-number'), /Enter Unix seconds/);
  assert.throws(() => toUnix('03/04/2024'), /Invalid date/);
  assert.throws(
    () => toIso('10000000000000', 'Seconds'),
    /supported JavaScript Date range/,
  );
});
