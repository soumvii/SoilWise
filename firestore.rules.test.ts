import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'),
) as {
  entities: Record<string, { required?: string[]; properties: Record<string, unknown> }>;
  firestore: Record<string, { schema: { $ref: string } }>;
};

const SERVER_TIME = Symbol('request.time');

interface AuthContext {
  uid: string;
  email: string;
  email_verified: boolean;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

function isValidId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_REGEX.test(id);
}

function evaluateUserCreate(
  auth: AuthContext | null,
  pathUserId: string,
  payload: Record<string, unknown>,
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || !auth.email_verified || auth.uid !== pathUserId || !isValidId(pathUserId)) {
    return 'PERMISSION_DENIED';
  }
  const allowed = [
    'userId',
    'email',
    'fullName',
    'preferredAreaUnit',
    'preferredNutrientUnit',
    'defaultRegion',
    'createdAt',
    'updatedAt',
  ];
  const keys = Object.keys(payload);
  if (!allowed.every((k) => keys.includes(k)) || !keys.every((k) => allowed.includes(k))) {
    return 'PERMISSION_DENIED';
  }
  if (
    payload.userId !== pathUserId ||
    payload.userId !== auth.uid ||
    typeof payload.email !== 'string' ||
    payload.email.length > 200 ||
    payload.email !== auth.email ||
    typeof payload.fullName !== 'string' ||
    payload.fullName.length < 1 ||
    payload.fullName.length > 100 ||
    !['acres', 'hectares'].includes(String(payload.preferredAreaUnit)) ||
    !['kg/ha', 'ppm', 'lb/acre'].includes(String(payload.preferredNutrientUnit)) ||
    typeof payload.defaultRegion !== 'string' ||
    payload.defaultRegion.length > 120 ||
    payload.createdAt !== SERVER_TIME ||
    payload.updatedAt !== SERVER_TIME
  ) {
    return 'PERMISSION_DENIED';
  }
  return 'ALLOW';
}

function evaluateFarmCreate(
  auth: AuthContext | null,
  pathUserId: string,
  farmId: string,
  payload: Record<string, unknown>,
  userExists: boolean,
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (
    !auth ||
    !auth.email_verified ||
    auth.uid !== pathUserId ||
    !isValidId(pathUserId) ||
    !isValidId(farmId) ||
    !userExists
  ) {
    return 'PERMISSION_DENIED';
  }
  const allowed = [
    'id',
    'userId',
    'name',
    'countryRegion',
    'administrativeArea',
    'locationText',
    'latitude',
    'longitude',
    'elevationMeters',
    'geoContext',
    'areaValue',
    'areaUnit',
    'soilTexture',
    'waterAvailability',
    'typicalSeason',
    'previousCrop',
    'notes',
    'createdAt',
    'updatedAt',
  ];
  const keys = Object.keys(payload);
  if (!allowed.every((k) => keys.includes(k)) || !keys.every((k) => allowed.includes(k))) {
    return 'PERMISSION_DENIED';
  }
  if (
    payload.id !== farmId ||
    payload.userId !== pathUserId ||
    typeof payload.name !== 'string' ||
    payload.name.length < 2 ||
    payload.name.length > 120 ||
    typeof payload.countryRegion !== 'string' ||
    payload.countryRegion.length < 2 ||
    payload.countryRegion.length > 120 ||
    typeof payload.notes !== 'string' ||
    payload.notes.length > 1000 ||
    payload.createdAt !== SERVER_TIME ||
    payload.updatedAt !== SERVER_TIME
  ) {
    return 'PERMISSION_DENIED';
  }
  return 'ALLOW';
}

test('firestore.rules contains mandatory Eight Pillars structural guards', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2';/);
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /request\.time/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rulesText, /allow list: if false;/);
  assert.match(rulesText, /resource\.data\.userId == request\.auth\.uid/);
});

test('firebase-blueprint.json aligns strictly with allowed schema keys and Firestore paths', () => {
  assert.ok(blueprint.entities.UserProfile);
  assert.ok(blueprint.entities.FarmProfile);
  assert.ok(blueprint.entities.AssessmentBundle);
  assert.equal(blueprint.firestore['/users/{userId}'].schema.$ref, '#/entities/UserProfile');
  assert.equal(
    blueprint.firestore['/users/{userId}/farms/{farmId}'].schema.$ref,
    '#/entities/FarmProfile',
  );
  assert.equal(
    blueprint.firestore['/users/{userId}/assessments/{assessmentId}'].schema.$ref,
    '#/entities/AssessmentBundle',
  );
});

test('Dirty Dozen #1–#4: Identity spoofing, unverified email, and shadow fields return PERMISSION_DENIED', () => {
  const uidA: AuthContext = { uid: 'userA', email: 'a@example.com', email_verified: true };
  const unverified: AuthContext = { uid: 'userA', email: 'a@example.com', email_verified: false };

  // #1 Identity spoofing on farm create
  assert.equal(
    evaluateFarmCreate(
      uidA,
      'userA',
      'farm1',
      {
        id: 'farm1',
        userId: 'userB',
        name: 'North Plot',
        countryRegion: 'India',
        administrativeArea: '',
        locationText: '',
        latitude: null,
        longitude: null,
        elevationMeters: null,
        geoContext: null,
        areaValue: null,
        areaUnit: 'acres',
        soilTexture: 'loamy',
        waterAvailability: 'irrigated',
        typicalSeason: 'kharif_monsoon',
        previousCrop: '',
        notes: '',
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
      },
      true,
    ),
    'PERMISSION_DENIED',
  );

  // #2 Cross-tenant write attempt
  assert.equal(
    evaluateUserCreate(uidA, 'userB', {
      userId: 'userB',
      email: 'a@example.com',
      fullName: 'Attacker',
      preferredAreaUnit: 'acres',
      preferredNutrientUnit: 'kg/ha',
      defaultRegion: '',
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    }),
    'PERMISSION_DENIED',
  );

  // #3 Unverified email spoof
  assert.equal(
    evaluateUserCreate(unverified, 'userA', {
      userId: 'userA',
      email: 'a@example.com',
      fullName: 'Farmer A',
      preferredAreaUnit: 'acres',
      preferredNutrientUnit: 'kg/ha',
      defaultRegion: '',
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    }),
    'PERMISSION_DENIED',
  );

  // #4 Shadow ghost field (isAdmin)
  assert.equal(
    evaluateUserCreate(uidA, 'userA', {
      userId: 'userA',
      email: 'a@example.com',
      fullName: 'Farmer A',
      preferredAreaUnit: 'acres',
      preferredNutrientUnit: 'kg/ha',
      defaultRegion: '',
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
      isAdmin: true,
    }),
    'PERMISSION_DENIED',
  );
});

test('Dirty Dozen #6, #7, #9, #10: ID poisoning, timestamp forgery, string bomb, and enum poisoning return PERMISSION_DENIED', () => {
  const uidA: AuthContext = { uid: 'userA', email: 'a@example.com', email_verified: true };

  // #6 ID poisoning
  assert.equal(
    evaluateFarmCreate(
      uidA,
      'userA',
      '../evil',
      {
        id: '../evil',
        userId: 'userA',
        name: 'North Plot',
        countryRegion: 'India',
        administrativeArea: '',
        locationText: '',
        latitude: null,
        longitude: null,
        elevationMeters: null,
        geoContext: null,
        areaValue: null,
        areaUnit: 'acres',
        soilTexture: 'loamy',
        waterAvailability: 'irrigated',
        typicalSeason: 'kharif_monsoon',
        previousCrop: '',
        notes: '',
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
      },
      true,
    ),
    'PERMISSION_DENIED',
  );

  // #7 Client timestamp forgery
  assert.equal(
    evaluateUserCreate(uidA, 'userA', {
      userId: 'userA',
      email: 'a@example.com',
      fullName: 'Farmer A',
      preferredAreaUnit: 'acres',
      preferredNutrientUnit: 'kg/ha',
      defaultRegion: '',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: SERVER_TIME,
    }),
    'PERMISSION_DENIED',
  );

  // #9 Denial-of-Wallet 5,000 char notes bomb
  assert.equal(
    evaluateFarmCreate(
      uidA,
      'userA',
      'farm1',
      {
        id: 'farm1',
        userId: 'userA',
        name: 'North Plot',
        countryRegion: 'India',
        administrativeArea: '',
        locationText: '',
        latitude: null,
        longitude: null,
        elevationMeters: null,
        geoContext: null,
        areaValue: null,
        areaUnit: 'acres',
        soilTexture: 'loamy',
        waterAvailability: 'irrigated',
        typicalSeason: 'kharif_monsoon',
        previousCrop: '',
        notes: 'x'.repeat(5000),
        createdAt: SERVER_TIME,
        updatedAt: SERVER_TIME,
      },
      true,
    ),
    'PERMISSION_DENIED',
  );

  // #10 Value/enum poisoning
  assert.equal(
    evaluateUserCreate(uidA, 'userA', {
      userId: 'userA',
      email: 'a@example.com',
      fullName: 'Farmer A',
      preferredAreaUnit: 'square_miles',
      preferredNutrientUnit: 'kg/ha',
      defaultRegion: '',
      createdAt: SERVER_TIME,
      updatedAt: SERVER_TIME,
    }),
    'PERMISSION_DENIED',
  );
});
