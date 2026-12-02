'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { LogOut, Store, UserCheck } from 'lucide-react';
import {
  StaffSession,
  clearStaffSession,
  getStaffSession,
  staffLogout,
} from '@/lib/staffAuth';
import StaffLoginCard from './StaffLoginCard';
import OutletAndCategorySelector, { OutletListItem } from './OutletAndCategorySelector';
import CsvUploadAndPreview from './CsvUploadAndPreview';

interface MenuUploadWorkspaceProps {
  initialOutletId?: number | null;
}

export default function MenuUploadWorkspace({ initialOutletId }: MenuUploadWorkspaceProps) {
  const [session, setSession] = useState<StaffSession | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [selectedOutlet, setSelectedOutlet] = useState<OutletListItem | null>(null);

  useEffect(() => {
    setSession(getStaffSession());
    setHydrated(true);
  }, []);

  const handleLogout = useCallback(async () => {
    if (!session) return;
    await staffLogout(session);
    setSession(null);
    setSelectedOutlet(null);
    toast.success('Signed out.');
  }, [session]);

  const handleUnauthorized = useCallback(() => {
    clearStaffSession();
    setSession(null);
    setSelectedOutlet(null);
    toast.error('Session expired. Please sign in again.');
  }, []);

  if (!hydrated) {
    return (
      <div className="max-w-[900px] mx-auto bg-white rounded-medium p-8 shadow-nav text-center text-sm text-gray-500">
        Loading workspace...
      </div>
    );
  }

  if (!session) {
    return <StaffLoginCard onLoginSuccess={setSession} />;
  }

  return (
    <div className="max-w-[1150px] mx-auto space-y-6">
      {/* Logged-in Session Bar */}
      <div className="bg-white rounded-medium p-2.5 shadow-nav">
        <div className="bg-white border border-dashed rounded border-gray-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="w-9 h-9 rounded-full bg-green-50 border border-green-200 flex items-center justify-center">
              <UserCheck className="w-4 h-4" color="#15803d" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm text-gray-900">{session.name}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 capitalize font-medium">
                  {session.role}
                </span>
                <span className="text-xs text-gray-500 font-mono">UID: {session.userId}</span>
              </div>
              <p className="text-xs text-gray-500 mb-0">
                API: <code>{session.apiBaseUrl}</code>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              <Store className="w-3.5 h-3.5" />
              Onboard New Outlet
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              style={{ color: '#b91c1c' }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-red-200 bg-red-50 text-xs font-semibold hover:bg-red-100"
            >
              <LogOut className="w-3.5 h-3.5" color="#b91c1c" />
              <span style={{ color: '#b91c1c' }}>Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Step 1: Select Outlet */}
      <OutletAndCategorySelector
        session={session}
        initialOutletId={initialOutletId}
        selectedOutlet={selectedOutlet}
        onSelectOutlet={setSelectedOutlet}
        onUnauthorized={handleUnauthorized}
      />

      {/* Step 2 & 3: AI Prompt, CSV Preview/Validation, Bulk Upload & Report */}
      <CsvUploadAndPreview
        session={session}
        selectedOutlet={selectedOutlet}
        onUnauthorized={handleUnauthorized}
      />
    </div>
  );
}
