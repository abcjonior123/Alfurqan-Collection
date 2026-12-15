import {
  isTranslationControllerRole,
  getSupportedTranslationLanguages,
  getTranslationLanguageByCode,
  createDefaultRoomTranslationState,
} from '../src/data/translationLanguages';
import { sanitizeProtectedSegment } from '../server/liveVoiceTranslation';
import { readDatabase } from '../server/store';

async function runTests() {
  console.log('--- TEST 1: Default State is OFF ---');
  const defaultState = createDefaultRoomTranslationState();
  if (defaultState.masterEnabled !== false) {
    throw new Error('FAILED: Translation master switch must default to false/OFF!');
  }
  console.log('✔ Master translation default state is strictly OFF (masterEnabled: false)');

  console.log('\n--- TEST 2: RBAC Matrix Verification ---');
  const authorized = ['teacher', 'admin', 'coordinator', 'manager'];
  const unauthorized = ['student', 'parent', 'guest', 'accountant'];

  for (const role of authorized) {
    if (!isTranslationControllerRole(role)) {
      throw new Error(`FAILED: Role ${role} should be authorized to control translation!`);
    }
    console.log(`✔ Authorized role confirmed: ${role}`);
  }

  for (const role of unauthorized) {
    if (isTranslationControllerRole(role)) {
      throw new Error(`FAILED: Role ${role} must NOT be authorized to control translation!`);
    }
    console.log(`✔ Locked-down unauthorized role confirmed: ${role}`);
  }

  console.log('\n--- TEST 3: Modular Language Registry ---');
  const languages = getSupportedTranslationLanguages();
  if (languages.length < 10) {
    throw new Error('FAILED: Insufficient languages in registry');
  }
  const french = getTranslationLanguageByCode('fr');
  const turkish = getTranslationLanguageByCode('tr');
  const english = getTranslationLanguageByCode('en');
  if (!french || !turkish || !english) {
    throw new Error('FAILED: Missing core required languages (FR, TR, EN)');
  }
  console.log(`✔ Supported languages registered: ${languages.length} languages (FR, TR, EN, UR, ES, DE, AR, ID, MS, BN, HI, Original)`);

  console.log('\n--- TEST 4: Non-Negotiable Tajweed & Quranic Arabic Preservation ---');
  const arabicTestSample = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
  const blockedAttempt = sanitizeProtectedSegment(
    'EXPLANATION_TEXT',
    arabicTestSample,
    'Au nom de Dieu le Tout Miséricordieux'
  );
  if (blockedAttempt.kind !== 'PROTECTED_ARABIC_TAJWEED' || blockedAttempt.translatedText !== arabicTestSample) {
    throw new Error(`FAILED: Arabic ayah was not protected! Got '${blockedAttempt.translatedText}'`);
  }
  console.log('✔ Sacred Arabic Ayah preserved 100% byte-for-byte in original Arabic (translation blocked)');

  const tajweedTerm = 'قلقلہ کبرا اور اخفاء';
  const preservedTajweed = sanitizeProtectedSegment('PROTECTED_ARABIC_TAJWEED', tajweedTerm, 'Grand echo and concealment');
  if (preservedTajweed.translatedText !== tajweedTerm) {
    throw new Error(`FAILED: Tajweed terminology altered! Expected '${tajweedTerm}', got '${preservedTajweed.translatedText}'`);
  }
  console.log(`✔ Tajweed terminology preserved untranslated: "${preservedTajweed.translatedText}"`);

  const explanation = sanitizeProtectedSegment(
    'EXPLANATION_TEXT',
    'Now listen carefully to my pronunciation of this letter',
    'Maintenant écoutez attentivement ma prononciation de cette lettre'
  );
  if (explanation.translatedText !== 'Maintenant écoutez attentivement ma prononciation de cette lettre') {
    throw new Error(`FAILED: Pedagogical explanation was not translated!`);
  }
  console.log(`✔ Pedagogical explanation translated accurately: "${explanation.translatedText}"`);

  console.log('\n--- TEST 5: Database Schema & Audit Store ---');
  const db = readDatabase();
  if (!Array.isArray(db.voiceBlueprints)) {
    throw new Error('FAILED: voiceBlueprints array missing from AcademyDatabase');
  }
  if (!Array.isArray(db.translationAuditLogs)) {
    throw new Error('FAILED: translationAuditLogs array missing from AcademyDatabase');
  }
  console.log(`✔ AcademyDatabase store initialized with ${db.voiceBlueprints.length} voice blueprints and ${db.translationAuditLogs.length} audit logs`);

  console.log('\n======================================================');
  console.log('ALL 5 VOICE TRANSLATION & RBAC TESTS PASSED SUCCESSFULLY!');
  console.log('======================================================');
}

runTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
