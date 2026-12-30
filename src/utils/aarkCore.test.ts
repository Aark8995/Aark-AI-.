import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseMessageSegments,
  generateLuauFromBlueprint,
  projectIsometric,
  isValidSafeUrl,
  sanitizeId,
  formatDurationMs,
} from './aarkCore';
import { SAMPLE_BLUEPRINTS } from '../data/blueprints';

test('parseMessageSegments cleanly separates prose and Luau code fences', () => {
  const input = 'Here is a script:\n```luau\nprint("hello")\n```\nPlace it in ServerScriptService.';
  const segs = parseMessageSegments(input);
  assert.equal(segs.length, 3);
  assert.equal(segs[0].type, 'text');
  assert.equal(segs[1].type, 'code');
  assert.equal(segs[1].language, 'luau');
  assert.equal(segs[1].content, 'print("hello")');
  assert.equal(segs[2].type, 'text');
});

test('generateLuauFromBlueprint wraps builds in ChangeHistoryService waypoints', () => {
  const code = generateLuauFromBlueprint(SAMPLE_BLUEPRINTS[0]);
  assert.match(code, /ChangeHistoryService:SetWaypoint\("AARK_Before_/);
  assert.match(code, /ChangeHistoryService:SetWaypoint\("AARK_After_/);
  assert.match(code, /Instance\.new\("Part"\)/);
  assert.match(code, /part\.Anchored = true/);
  assert.match(code, /model\.Parent = workspace/);
});

test('projectIsometric returns deterministic 2D coordinates', () => {
  const [x1, y1] = projectIsometric([0, 0, 0], 0, 10, 200, 150);
  assert.equal(x1, 200);
  assert.equal(y1, 150);
  const [x2, y2] = projectIsometric([10, 5, 0], 45, 10, 200, 150);
  assert.ok(Number.isFinite(x2) && Number.isFinite(y2));
});

test('isValidSafeUrl rejects javascript and data schemes', () => {
  assert.equal(isValidSafeUrl('https://example.com'), true);
  assert.equal(isValidSafeUrl('/studio'), true);
  assert.equal(isValidSafeUrl('javascript:alert(1)'), false);
  assert.equal(isValidSafeUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('sanitizeId strips unsafe characters and truncates to 128 chars', () => {
  assert.equal(sanitizeId('proj/../../evil?id=1'), 'projevilid1');
  assert.ok(sanitizeId('a'.repeat(300)).length === 128);
});

test('formatDurationMs formats sub-second and multi-second timings cleanly', () => {
  assert.equal(formatDurationMs(420), '420 ms');
  assert.equal(formatDurationMs(2345), '2.35 s');
});
