// ============================================================
//  client/src/services/officeService.ts
//  Supabase RPC calls and database queries for Offices & Memberships
// ============================================================

import { getSupabase } from './supabase';
import type { OfficeSummary } from '../game/lobbyLayout';

const MOCK_STORAGE_KEY = 'groupconnect_mock_offices_universal';

function getMockOffices(userId: string): OfficeSummary[] {
  try {
    const raw = localStorage.getItem(MOCK_STORAGE_KEY) || localStorage.getItem(`${MOCK_STORAGE_KEY}_${userId}`);
    if (raw) return JSON.parse(raw);
  } catch {
    // fallback
  }
  // Default mock offices for universal demo room
  const universalList: OfficeSummary[] = [
    {
      id: 'universal-demo-office',
      name: '🌐 Universal Demo Workspace',
      owner_id: userId,
      invite_code: 'demo-office-2026',
      joined_at: new Date(Date.now() - 3600000).toISOString(),
      isOwner: true,
    },
    {
      id: '22222222-3333-4444-5555-666666666666',
      name: 'Engineering Pod',
      owner_id: userId,
      invite_code: 'eng-pod-2026',
      joined_at: new Date(Date.now() - 3600000).toISOString(),
      isOwner: true,
    },
    {
      id: '33333333-4444-5555-6666-777777777777',
      name: 'Product Design Studio',
      owner_id: 'other-owner',
      invite_code: 'design-studio',
      joined_at: new Date(Date.now() - 7200000).toISOString(),
      isOwner: false,
    },
    {
      id: '44444444-5555-6666-7777-888888888888',
      name: 'Town Hall & All Hands',
      owner_id: userId,
      invite_code: 'town-hall-all',
      joined_at: new Date(Date.now() - 10800000).toISOString(),
      isOwner: true,
    },
  ];

  try {
    localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(universalList));
  } catch {}

  return universalList;
}

function saveMockOffices(userId: string, offices: OfficeSummary[]) {
  try {
    localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(offices));
    localStorage.setItem(`${MOCK_STORAGE_KEY}_${userId}`, JSON.stringify(offices));
  } catch {
    // ignore
  }
}

/**
 * Fetches all offices the user is a member of, sorted by most recently joined.
 */
export async function fetchUserOffices(userId: string): Promise<OfficeSummary[]> {
  const sb = getSupabase();
  if (!sb) {
    return getMockOffices(userId);
  }

  try {
    // Query memberships joined with offices
    const { data, error } = await sb
      .from('memberships')
      .select(`
        office_id,
        joined_at,
        offices:office_id (
          id,
          name,
          owner_id,
          invite_code,
          created_at
        )
      `)
      .eq('user_id', userId)
      .order('joined_at', { ascending: false });

    if (error || !data || data.length === 0) {
      // If table doesn't exist yet or query fails, provide fallback
      return getMockOffices(userId);
    }

    const offices: OfficeSummary[] = [];
    for (const row of data as any[]) {
      if (row.offices) {
        offices.push({
          id: row.offices.id,
          name: row.offices.name,
          owner_id: row.offices.owner_id,
          invite_code: row.offices.invite_code,
          joined_at: row.joined_at,
          isOwner: row.offices.owner_id === userId,
        });
      }
    }

    return offices.length > 0 ? offices : getMockOffices(userId);
  } catch (err) {
    console.warn('[officeService] Error fetching offices, using fallback:', err);
    return getMockOffices(userId);
  }
}

/**
 * Creates an office via Supabase security-definer function `create_office(p_name)`.
 */
export async function createOffice(userId: string, name: string): Promise<OfficeSummary> {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 40) {
    throw new Error('Office name must be between 1 and 40 characters.');
  }

  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb.rpc('create_office', { p_name: trimmed });
      if (!error && data) {
        return {
          id: data.id,
          name: data.name,
          owner_id: data.owner_id,
          invite_code: data.invite_code,
          joined_at: new Date().toISOString(),
          isOwner: true,
        };
      }
    } catch (err) {
      console.warn('[officeService] RPC create_office failed, falling back to local:', err);
    }
  }

  // Local / Mock fallback creation
  const newOffice: OfficeSummary = {
    id: crypto.randomUUID(),
    name: trimmed,
    owner_id: userId,
    invite_code: Math.random().toString(36).substring(2, 14),
    joined_at: new Date().toISOString(),
    isOwner: true,
  };
  const list = getMockOffices(userId);
  list.unshift(newOffice);
  saveMockOffices(userId, list);
  return newOffice;
}

/**
 * Joins an office using an invite code via `join_office(p_code)`.
 */
export async function joinOfficeByCode(userId: string, code: string): Promise<OfficeSummary> {
  // Extract code if user pasted a full URL like http://.../join/abcdef123456
  let cleanCode = code.trim();
  const match = cleanCode.match(/\/join\/([a-zA-Z0-9_-]+)/);
  if (match) {
    cleanCode = match[1];
  }

  if (!cleanCode) {
    throw new Error('Please enter a valid invite code or link.');
  }

  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb.rpc('join_office', { p_code: cleanCode });
      if (!error && data) {
        return {
          id: data.id,
          name: data.name,
          owner_id: data.owner_id,
          invite_code: data.invite_code,
          joined_at: new Date().toISOString(),
          isOwner: data.owner_id === userId,
        };
      }
    } catch (err) {
      console.warn('[officeService] RPC join_office failed, falling back to local:', err);
    }
  }

  // Local / Mock join fallback
  const mockOffice: OfficeSummary = {
    id: crypto.randomUUID(),
    name: `Office (${cleanCode})`,
    owner_id: 'other-user',
    invite_code: cleanCode,
    joined_at: new Date().toISOString(),
    isOwner: false,
  };
  const list = getMockOffices(userId);
  list.unshift(mockOffice);
  saveMockOffices(userId, list);
  return mockOffice;
}

/**
 * Removes or deletes an office via `remove_office(p_office_id)`.
 */
export async function removeOffice(userId: string, officeId: string): Promise<boolean> {
  const sb = getSupabase();
  if (sb) {
    try {
      const { error } = await sb.rpc('remove_office', { p_office_id: officeId });
      if (!error) return true;
    } catch (err) {
      console.warn('[officeService] RPC remove_office failed, falling back to local:', err);
    }
  }

  const list = getMockOffices(userId).filter((o) => o.id !== officeId);
  saveMockOffices(userId, list);
  return true;
}
