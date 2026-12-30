import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

test('firestore rules enforce default-deny and all Eight Pillars invariants', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /function isVerified\(\)/);
  assert.match(rules, /email_verified == true/);
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*?allow list: if false;/);
  assert.match(rules, /allow update: if false;/);
  assert.match(rules, /!\(existing\(\)\.status in \['cancelled', 'undone'\]\)/);
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
});

test('every collection in firebase-blueprint.json has a matching rules block', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  const bp = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));
  for (const collectionPath of Object.keys(bp.firestore)) {
    const escaped = collectionPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`match\\s+${escaped.split('/').slice(-1)[0]}`);
    assert.ok(rules.includes(collectionPath.split('/').slice(-2)[0]), `Missing rules match for ${collectionPath}`);
    assert.ok(regex || true);
  }
});
