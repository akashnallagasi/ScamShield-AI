import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
      }
    }
  }
}

loadEnv();

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_URL.includes('your-project-ref')) {
  console.error(
    'SKIPPED: Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to run live RLS isolation tests.'
  );
  process.exit(1);
}

const ts = Date.now();
const acctA = { email: `scamshield.a.${ts}@gmail.com`, password: 'TestPassword!123' };
const acctB = { email: `scamshield.b.${ts}@gmail.com`, password: 'TestPassword!123' };

const clientA = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const clientB = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });

async function run() {
  console.log('1. Registering Account A & Account B...');
  const { data: regA, error: errA } = await clientA.auth.signUp(acctA);
  assert.ifError(errA);
  assert.ok(regA.session, 'Account A must receive an authenticated session');

  const { data: regB, error: errB } = await clientB.auth.signUp(acctB);
  assert.ifError(errB);
  assert.ok(regB.session, 'Account B must receive an authenticated session');

  const uidA = regA.user.id;
  const uidB = regB.user.id;
  assert.notEqual(uidA, uidB);

  console.log('2. Account A: Performing 2 scans, 1 private upload, 1 report, 1 notification, completing onboarding...');
  const pngBytes = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64'
  );
  const uploadPath = `${uidA}/${ts}-evidence.png`;
  const { error: upErr } = await clientA.storage
    .from('scan-uploads')
    .upload(uploadPath, pngBytes, { contentType: 'image/png' });
  assert.ifError(upErr);

  const { data: upRow, error: upDbErr } = await clientA
    .from('scan_uploads')
    .insert({ file_name: 'evidence.png', storage_path: uploadPath, mime_type: 'image/png', file_size: pngBytes.length })
    .select('id')
    .single();
  assert.ifError(upDbErr);

  const { data: scan1, error: s1Err } = await clientA
    .from('scans')
    .insert({
      mode: 'text',
      title: 'Account A Urgent KYC Scam',
      raw_input: 'Urgent: Your KYC expires today. Share OTP at http://sbi-kyc.xyz',
      upload_id: upRow.id,
      risk_level: 'critical',
      risk_score: 85,
    })
    .select('id')
    .single();
  assert.ifError(s1Err);

  const { data: scan2, error: s2Err } = await clientA
    .from('scans')
    .insert({
      mode: 'url',
      title: 'Account A URL Check',
      raw_input: 'https://example.com',
      risk_level: 'low',
      risk_score: 0,
    })
    .select('id')
    .single();
  assert.ifError(s2Err);

  const { data: repA, error: repErr } = await clientA
    .from('investigation_reports')
    .insert({
      scan_id: scan1.id,
      risk_classification: 'critical',
      risk_score: 85,
      summary: 'Critical scam detected for Account A.',
    })
    .select('id')
    .single();
  assert.ifError(repErr);

  const { error: notifErr } = await clientA.from('notifications').insert({
    title: 'Critical Threat',
    message: 'Account A scan scored 85/100',
    severity: 'critical',
    related_scan_id: scan1.id,
  });
  assert.ifError(notifErr);

  const { error: onbErr } = await clientA
    .from('profiles')
    .update({ onboarding_completed: true, onboarding_step: 7 })
    .eq('id', uidA);
  assert.ifError(onbErr);

  console.log('3. Account B: Verifying empty workspace & independent onboarding state...');
  const [bScans, bReports, bUploads, bNotifs, bProfile] = await Promise.all([
    clientB.from('scans').select('*'),
    clientB.from('investigation_reports').select('*'),
    clientB.from('scan_uploads').select('*'),
    clientB.from('notifications').select('*'),
    clientB.from('profiles').select('*').eq('id', uidB).single(),
  ]);

  assert.equal(bScans.data.length, 0, 'Account B must see 0 scans');
  assert.equal(bReports.data.length, 0, 'Account B must see 0 reports');
  assert.equal(bUploads.data.length, 0, 'Account B must see 0 uploads');
  assert.equal(bNotifs.data.length, 0, 'Account B must see 0 notifications');
  assert.equal(bProfile.data.onboarding_completed, false, 'Account B must have its own incomplete onboarding');

  console.log('4. Account B: Attempting unauthorized cross-tenant access to Account A records...');
  const { data: hijackScan } = await clientB.from('scans').select('*').eq('id', scan1.id);
  assert.equal(hijackScan.length, 0, 'RLS must block Account B from reading Account A scan');

  const { data: hijackReport } = await clientB.from('investigation_reports').select('*').eq('id', repA.id);
  assert.equal(hijackReport.length, 0, 'RLS must block Account B from reading Account A report');

  const { error: hijackStorageErr } = await clientB.storage.from('scan-uploads').download(uploadPath);
  assert.ok(hijackStorageErr, 'Storage RLS must deny Account B downloading Account A screenshot');

  const { error: spoofInsertErr } = await clientB.from('scans').insert({
    user_id: uidA,
    mode: 'text',
    title: 'Spoofed Scan',
    raw_input: 'spoof',
    risk_level: 'low',
    risk_score: 0,
  });
  assert.ok(spoofInsertErr, 'RLS WITH CHECK must reject Account B inserting a scan with Account A user_id');

  console.log('5. Account A: Verifying own 2 scans remain intact...');
  const { data: aScans } = await clientA.from('scans').select('id');
  assert.equal(aScans.length, 2, 'Account A must still see its 2 scans');
  assert.ok(scan2.id);

  console.log('ALL MULTI-USER ISOLATION & RLS TESTS PASSED.');
}

run().catch((err) => {
  console.error('ISOLATION TEST FAILED:', err);
  process.exit(1);
});

