// ============================================================
//  scripts/check-env.ts
//  Validates all environment variables, Supabase connection,
//  roles, tables, RPC functions, and LiveKit configuration.
//  Prints PASS / FAIL per item without printing secret keys.
// ============================================================

import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

// Load server and client envs
const serverEnvPath = path.resolve('server/.env');
const clientEnvPath = path.resolve('client/.env');
const clientEnvLocalPath = path.resolve('client/.env.local');

const serverEnv = fs.existsSync(serverEnvPath) ? dotenv.parse(fs.readFileSync(serverEnvPath)) : {};
const clientEnv = fs.existsSync(clientEnvPath) ? dotenv.parse(fs.readFileSync(clientEnvPath)) : {};
const clientEnvLocal = fs.existsSync(clientEnvLocalPath) ? dotenv.parse(fs.readFileSync(clientEnvLocalPath)) : {};

// Merged client env
const mergedClientEnv = { ...clientEnv, ...clientEnvLocal };

interface CheckResult {
  name: string;
  passed: boolean;
  message: string;
  fix?: string;
}

const results: CheckResult[] = [];

function parseJwtRole(token?: string): string | null {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
    return payload.role || null;
  } catch {
    return null;
  }
}

async function runChecks() {
  console.log('\n🔍 ========================================================');
  console.log('   GroupConnect Environment & Supabase Verification');
  console.log('========================================================\n');

  // 1. Client Environment Files
  const hasClientEnv = fs.existsSync(clientEnvPath) || fs.existsSync(clientEnvLocalPath);
  results.push({
    name: 'Client .env file exists',
    passed: hasClientEnv,
    message: hasClientEnv ? 'client/.env or client/.env.local present' : 'Missing client/.env file',
    fix: 'Create client/.env with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY',
  });

  // 2. Server Environment File
  const hasServerEnv = fs.existsSync(serverEnvPath);
  results.push({
    name: 'Server .env file exists',
    passed: hasServerEnv,
    message: hasServerEnv ? 'server/.env present' : 'Missing server/.env file',
    fix: 'Create server/.env with SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and LIVEKIT_*',
  });

  // 3. Client VITE_SUPABASE_URL
  const clientUrl = mergedClientEnv.VITE_SUPABASE_URL || '';
  const validClientUrl = Boolean(clientUrl && clientUrl.startsWith('https://') && clientUrl.includes('.supabase.co'));
  results.push({
    name: 'Client VITE_SUPABASE_URL format',
    passed: validClientUrl,
    message: validClientUrl ? `Valid format: ${clientUrl.slice(0, 15)}...` : 'Missing or invalid URL format',
    fix: 'Set VITE_SUPABASE_URL=https://<your-project>.supabase.co in client/.env',
  });

  // 4. Client VITE_SUPABASE_ANON_KEY & Role Verification
  const clientAnonKey = mergedClientEnv.VITE_SUPABASE_ANON_KEY || '';
  const anonRole = parseJwtRole(clientAnonKey);
  const isAnonValid = Boolean(clientAnonKey && anonRole === 'anon');
  results.push({
    name: 'Client VITE_SUPABASE_ANON_KEY role',
    passed: isAnonValid,
    message: isAnonValid
      ? 'Valid JWT with role="anon"'
      : anonRole === 'service_role'
      ? 'CRITICAL: Swapped key! client is using service_role key instead of anon key'
      : 'Missing or malformed anon key',
    fix: 'Copy the public "anon" key (not service_role) from Supabase Settings → API into client/.env',
  });

  // 5. Server SUPABASE_URL
  const serverUrl = serverEnv.SUPABASE_URL || '';
  const validServerUrl = Boolean(serverUrl && serverUrl.startsWith('https://') && serverUrl.includes('.supabase.co'));
  results.push({
    name: 'Server SUPABASE_URL format',
    passed: validServerUrl,
    message: validServerUrl ? `Valid format: ${serverUrl.slice(0, 15)}...` : 'Missing or invalid URL format',
    fix: 'Set SUPABASE_URL=https://<your-project>.supabase.co in server/.env',
  });

  // 6. Server SUPABASE_SERVICE_ROLE_KEY & Role Verification
  const serverServiceKey = serverEnv.SUPABASE_SERVICE_ROLE_KEY || '';
  const serviceRole = parseJwtRole(serverServiceKey);
  const isServiceValid = Boolean(serverServiceKey && serviceRole === 'service_role');
  results.push({
    name: 'Server SUPABASE_SERVICE_ROLE_KEY role',
    passed: isServiceValid,
    message: isServiceValid
      ? 'Valid JWT with role="service_role"'
      : serviceRole === 'anon'
      ? 'CRITICAL: Swapped key! server is using public anon key instead of service_role key'
      : 'Missing or malformed service_role key',
    fix: 'Copy the secret "service_role" key from Supabase Settings → API into server/.env',
  });

  // 7. LiveKit Configuration
  const lkUrl = serverEnv.LIVEKIT_URL || '';
  const lkKey = serverEnv.LIVEKIT_API_KEY || '';
  const lkSecret = serverEnv.LIVEKIT_API_SECRET || '';
  const isLkConfigured = Boolean(lkUrl && lkKey && lkSecret && lkUrl.startsWith('wss://'));
  results.push({
    name: 'LiveKit Cloud credentials',
    passed: isLkConfigured,
    message: isLkConfigured ? `Configured for ${lkUrl.slice(0, 20)}...` : 'Missing or incomplete LiveKit credentials',
    fix: 'Add LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET to server/.env',
  });

  // 8. Ping Supabase Auth API
  const testUrl = serverUrl || clientUrl;
  let authApiReachable = false;
  if (testUrl) {
    try {
      const res = await fetch(`${testUrl}/auth/v1/health`, {
        headers: clientAnonKey ? { apikey: clientAnonKey } : {},
      });
      authApiReachable = res.ok;
      results.push({
        name: 'Supabase Auth Endpoint Reachability',
        passed: authApiReachable,
        message: authApiReachable ? `Status ${res.status} OK (GoTrue active)` : `HTTP ${res.status} returned`,
        fix: 'Check project status at https://supabase.com/dashboard and verify URL',
      });
    } catch (err: any) {
      results.push({
        name: 'Supabase Auth Endpoint Reachability',
        passed: false,
        message: `Network error: ${err?.message || err}`,
        fix: 'Check DNS resolution and internet connectivity to supabase.co',
      });
    }
  }

  // 9. Inspect Database Schema & Tables with service_role client
  if (testUrl && serverServiceKey && isServiceValid) {
    const admin = createClient(testUrl, serverServiceKey);

    // 9a. Check profiles table
    try {
      const { error: profErr } = await admin.from('profiles').select('id').limit(1);
      if (!profErr) {
        results.push({
          name: "Database table 'public.profiles'",
          passed: true,
          message: 'Table exists with accessible schema cache',
        });
      } else {
        results.push({
          name: "Database table 'public.profiles'",
          passed: false,
          message: `Code: ${profErr.code} — ${profErr.message}`,
          fix: 'Run supabase/schema.sql in the Supabase SQL Editor',
        });
      }
    } catch (e: any) {
      results.push({
        name: "Database table 'public.profiles'",
        passed: false,
        message: `Query error: ${e?.message}`,
        fix: 'Run supabase/schema.sql in the Supabase SQL Editor',
      });
    }

    // 9b. Check offices table
    try {
      const { error: offErr } = await admin.from('offices').select('id').limit(1);
      if (!offErr) {
        results.push({
          name: "Database table 'public.offices'",
          passed: true,
          message: 'Table exists with accessible schema cache',
        });
      } else {
        results.push({
          name: "Database table 'public.offices'",
          passed: false,
          message: `Code: ${offErr.code} — ${offErr.message}`,
          fix: 'Run supabase/schema.sql in the Supabase SQL Editor',
        });
      }
    } catch (e: any) {
      results.push({
        name: "Database table 'public.offices'",
        passed: false,
        message: `Query error: ${e?.message}`,
        fix: 'Run supabase/schema.sql in the Supabase SQL Editor',
      });
    }

    // 9c. Check memberships table
    try {
      const { error: memErr } = await admin.from('memberships').select('user_id').limit(1);
      if (!memErr) {
        results.push({
          name: "Database table 'public.memberships'",
          passed: true,
          message: 'Table exists with accessible schema cache',
        });
      } else {
        results.push({
          name: "Database table 'public.memberships'",
          passed: false,
          message: `Code: ${memErr.code} — ${memErr.message}`,
          fix: 'Run supabase/schema.sql in the Supabase SQL Editor',
        });
      }
    } catch (e: any) {
      results.push({
        name: "Database table 'public.memberships'",
        passed: false,
        message: `Query error: ${e?.message}`,
        fix: 'Run supabase/schema.sql in the Supabase SQL Editor',
      });
    }

    // 9d. Check RPC function create_office
    try {
      const { error: rpcErr } = await admin.rpc('create_office', { p_name: 'test' });
      // If error is PGRST202, function is missing. If it says auth.uid() null or similar, function exists!
      if (!rpcErr || (rpcErr.code !== 'PGRST202' && !rpcErr.message.includes('Could not find the function'))) {
        results.push({
          name: "Database function 'public.create_office'",
          passed: true,
          message: 'RPC function exists in schema',
        });
      } else {
        results.push({
          name: "Database function 'public.create_office'",
          passed: false,
          message: `Code: ${rpcErr.code} — ${rpcErr.message}`,
          fix: 'Run supabase/schema.sql in the Supabase SQL Editor',
        });
      }
    } catch (e: any) {
      results.push({
        name: "Database function 'public.create_office'",
        passed: false,
        message: `RPC error: ${e?.message}`,
        fix: 'Run supabase/schema.sql in the Supabase SQL Editor',
      });
    }

    // 9e. Check RPC function update_outfit
    try {
      const { error: rpcErr } = await admin.rpc('update_outfit', { p_outfit: {} });
      if (!rpcErr || (rpcErr.code !== 'PGRST202' && !rpcErr.message.includes('Could not find the function'))) {
        results.push({
          name: "Database function 'public.update_outfit'",
          passed: true,
          message: 'RPC function exists in schema',
        });
      } else {
        results.push({
          name: "Database function 'public.update_outfit'",
          passed: false,
          message: `Code: ${rpcErr.code} — ${rpcErr.message}`,
          fix: 'Run supabase/schema.sql in the Supabase SQL Editor',
        });
      }
    } catch (e: any) {
      results.push({
        name: "Database function 'public.update_outfit'",
        passed: false,
        message: `RPC error: ${e?.message}`,
        fix: 'Run supabase/schema.sql in the Supabase SQL Editor',
      });
    }
  }

  // Summary display
  let allPassed = true;
  for (const r of results) {
    const badge = r.passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${badge} [${r.name}]`);
    console.log(`   └─ ${r.message}`);
    if (!r.passed && r.fix) {
      console.log(`   💡 FIX: ${r.fix}`);
      allPassed = false;
    }
    console.log('');
  }

  console.log('========================================================');
  if (allPassed) {
    console.log('🎉 ALL ENVIRONMENT & SUPABASE CHECKS PASSED!\n');
    process.exit(0);
  } else {
    console.log('⚠️  SOME CHECKS FAILED. Please review the FIX recommendations above.\n');
    // Exit with code 0 or 1 based on critical failures
    process.exit(allPassed ? 0 : 1);
  }
}

runChecks().catch((err) => {
  console.error('[check:env] Fatal script error:', err);
  process.exit(1);
});
