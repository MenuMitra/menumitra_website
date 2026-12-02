'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Check, RefreshCw, Search, Store } from 'lucide-react';
import { V24_APP_SOURCE, getV24ApiUrl } from '@/config/api';
import { StaffSession, extractApiErrorMessage } from '@/lib/staffAuth';

export interface OutletListItem {
  outlet_id: number;
  outlet_code?: string;
  outlet_name: string;
  outlet_type?: string;
  mobile?: string;
  outlet_status: boolean;
  is_active: boolean;
  account_type?: string;
  total_order_count?: number;
}

interface OutletAndCategorySelectorProps {
  session: StaffSession;
  initialOutletId?: number | null;
  selectedOutlet: OutletListItem | null;
  onSelectOutlet: (outlet: OutletListItem | null) => void;
  onUnauthorized: () => void;
}

export default function OutletAndCategorySelector({
  session,
  initialOutletId,
  selectedOutlet,
  onSelectOutlet,
  onUnauthorized,
}: OutletAndCategorySelectorProps) {
  const [outlets, setOutlets] = useState<OutletListItem[]>([]);
  const [loadingOutlets, setLoadingOutlets] = useState(false);
  const [outletsError, setOutletsError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'inactive' | 'active'>('all');

  const authHeaders = useMemo(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.accessToken}`,
    }),
    [session.accessToken]
  );

  const fetchOutlets = useCallback(async () => {
    setLoadingOutlets(true);
    setOutletsError('');
    try {
      const response = await axios.post<{ data?: OutletListItem[] }>(
        getV24ApiUrl('listviewOutlet', session.apiBaseUrl),
        { user_id: session.userId, app_source: V24_APP_SOURCE },
        { headers: authHeaders }
      );
      const list = Array.isArray(response.data?.data) ? response.data.data : [];
      setOutlets(list);

      if (initialOutletId && !selectedOutlet) {
        const match = list.find((o) => Number(o.outlet_id) === Number(initialOutletId));
        if (match) {
          onSelectOutlet(match);
        }
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        onUnauthorized();
        return;
      }
      const msg = extractApiErrorMessage(err, 'Failed to load outlets.');
      setOutletsError(msg);
      toast.error(msg);
    } finally {
      setLoadingOutlets(false);
    }
  }, [
    authHeaders,
    initialOutletId,
    onSelectOutlet,
    onUnauthorized,
    selectedOutlet,
    session.apiBaseUrl,
    session.userId,
  ]);

  useEffect(() => {
    fetchOutlets();
  }, [fetchOutlets]);

  const filteredOutlets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return outlets.filter((o) => {
      if (statusFilter === 'inactive' && o.outlet_status) return false;
      if (statusFilter === 'active' && !o.outlet_status) return false;
      if (!q) return true;
      return (
        (o.outlet_name || '').toLowerCase().includes(q) ||
        String(o.outlet_id).includes(q) ||
        (o.outlet_code || '').toLowerCase().includes(q) ||
        (o.mobile || '').toLowerCase().includes(q)
      );
    });
  }, [outlets, searchQuery, statusFilter]);

  const counts = useMemo(() => {
    const active = outlets.filter((o) => o.outlet_status).length;
    return {
      all: outlets.length,
      active,
      inactive: outlets.length - active,
    };
  }, [outlets]);

  return (
    <div className="bg-white rounded-medium p-2.5 shadow-nav">
      <div className="bg-white border border-dashed rounded border-gray-200 p-6 flex flex-col">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <Store className="w-5 h-5 text-primary" />
            <h3 className="text-lg font-bold text-paragraph mb-0">1. Select Target Outlet</h3>
          </div>
          <button
            type="button"
            onClick={fetchOutlets}
            disabled={loadingOutlets}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingOutlets ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Search & Status Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div
            style={{ backgroundColor: '#ffffff', border: '1px solid #d1d5db' }}
            className="flex-1 flex items-center gap-2.5 rounded-full px-4 py-2"
          >
            <Search className="w-4 h-4 shrink-0" color="#9ca3af" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by outlet name, ID, code, or mobile..."
              style={{
                border: 'none',
                outline: 'none',
                backgroundColor: 'transparent',
                width: '100%',
                color: '#111827',
              }}
              className="text-sm placeholder:text-gray-400"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'all', label: `All (${counts.all})` },
                { id: 'inactive', label: `Inactive (${counts.inactive})` },
                { id: 'active', label: `Active (${counts.active})` },
              ] as const
            ).map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  style={{
                    backgroundColor: isActive ? '#18181b' : '#ffffff',
                    color: isActive ? '#ffffff' : '#374151',
                    borderColor: isActive ? '#18181b' : '#e5e7eb',
                  }}
                  className="px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors"
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {outletsError && (
          <div className="mb-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {outletsError}
          </div>
        )}

        {/* Outlets List */}
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <div
            style={{ minHeight: '220px', maxHeight: '340px', overflowY: 'auto', overflowX: 'hidden' }}
            className="divide-y divide-gray-100"
          >
            {loadingOutlets && outlets.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">Loading outlets...</div>
            ) : filteredOutlets.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">
                No outlets match your filter.
              </div>
            ) : (
              filteredOutlets.map((outlet) => {
                const isSelected = selectedOutlet?.outlet_id === outlet.outlet_id;
                return (
                  <button
                    key={outlet.outlet_id}
                    type="button"
                    onClick={() => onSelectOutlet(outlet)}
                    style={{ backgroundColor: isSelected ? '#fff7ed' : '#ffffff' }}
                    className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors hover:bg-gray-50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-gray-900 truncate">
                          {outlet.outlet_name || `Outlet #${outlet.outlet_id}`}
                        </span>
                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                          ID: {outlet.outlet_id}
                        </span>
                        {outlet.outlet_code && (
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                            Code: {outlet.outlet_code}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-500 mt-1 flex items-center gap-3 flex-wrap">
                        {outlet.outlet_type && (
                          <span className="capitalize">{outlet.outlet_type.replace(/_/g, ' ')}</span>
                        )}
                        {outlet.mobile && <span>{outlet.mobile}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${
                          outlet.outlet_status
                            ? 'bg-green-50 text-green-700 border-green-200'
                            : 'bg-yellow-50 text-yellow-800 border-yellow-200'
                        }`}
                      >
                        {outlet.outlet_status ? 'Active' : 'Inactive'}
                      </span>
                      {isSelected && (
                        <span
                          style={{ backgroundColor: '#18181b', color: '#ffffff' }}
                          className="w-6 h-6 rounded-full flex items-center justify-center"
                        >
                          <Check className="w-3.5 h-3.5" color="#ffffff" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
