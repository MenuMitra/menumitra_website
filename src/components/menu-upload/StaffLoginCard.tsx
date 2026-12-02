'use client';

import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Lock, Phone, ShieldCheck, Settings2, ArrowLeft } from 'lucide-react';
import { V24_ENV_PRESETS } from '@/config/api';
import {
  StaffSession,
  extractApiErrorMessage,
  getSavedV24BaseUrl,
  saveV24BaseUrl,
  staffLoginStep1,
  staffVerifyPinStep2,
} from '@/lib/staffAuth';

interface StaffLoginCardProps {
  onLoginSuccess: (session: StaffSession) => void;
}

export default function StaffLoginCard({ onLoginSuccess }: StaffLoginCardProps) {
  const [step, setStep] = useState<'mobile' | 'pin'>('mobile');
  const [mobile, setMobile] = useState('');
  const [pin, setPin] = useState('');
  const [detectedRole, setDetectedRole] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [showEnvConfig, setShowEnvConfig] = useState(false);
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(() => getSavedV24BaseUrl());

  const isMobileValid = /^[6-9]\d{9}$/.test(mobile);
  const isPinValid = /^\d{4}$/.test(pin);

  const handleBaseUrlChange = (nextUrl: string) => {
    setApiBaseUrl(nextUrl);
    saveV24BaseUrl(nextUrl);
  };

  const handleMobileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMobileValid) {
      setError('Enter a valid 10-digit mobile number starting with 6–9.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const data = await staffLoginStep1(mobile, apiBaseUrl);
      setDetectedRole(data?.role || null);
      setStep('pin');
      toast.success('Account verified. Enter your 4-digit PIN.');
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Unable to verify mobile number.');
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPinValid) {
      setError('Enter your 4-digit numeric PIN.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const session = await staffVerifyPinStep2(mobile, pin, apiBaseUrl);
      toast.success(`Welcome, ${session.name}!`);
      onLoginSuccess(session);
    } catch (err) {
      const msg = extractApiErrorMessage(err, 'Invalid PIN or inactive session.');
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 max-w-[540px] mx-auto">
      <div className="bg-white rounded-medium p-2.5 shadow-nav">
        <div className="bg-white border border-dashed rounded border-gray-200 p-8 max-md:p-5">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center"
                style={{ backgroundColor: '#fff7ed', border: '1px solid #fed7aa' }}
              >
                <ShieldCheck className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-paragraph mb-0">Staff Sign In</h3>
                <p className="text-xs text-gray-500 mb-0">
                  Use your registered MenuMitra mobile &amp; 4-digit PIN
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowEnvConfig((v) => !v)}
              className="p-2 rounded-full border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-50 transition-colors"
              title="API Environment Settings"
            >
              <Settings2 className="w-4 h-4" />
            </button>
          </div>

          {showEnvConfig && (
            <div className="mb-6 p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-gray-600">
                  v2.4 API Server
                </span>
                <div className="flex gap-1.5 flex-wrap">
                  {(
                    [
                      ['production', V24_ENV_PRESETS.production],
                      ['uat', V24_ENV_PRESETS.uat],
                    ] as const
                  ).map(([label, url]) => {
                    const isSelected = apiBaseUrl.replace(/\/+$/, '') === url;
                    const displayLabel = label === 'uat' ? 'UAT' : label;
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => handleBaseUrlChange(url)}
                        style={{
                          backgroundColor: isSelected ? '#18181b' : '#ffffff',
                          color: isSelected ? '#ffffff' : '#374151',
                          borderColor: isSelected ? '#18181b' : '#d1d5db',
                          padding: '4px 12px',
                        }}
                        className="rounded-full text-xs font-medium border transition-colors capitalize"
                      >
                        <span style={{ color: isSelected ? '#ffffff' : '#374151' }}>
                          {displayLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <input
                type="url"
                value={apiBaseUrl}
                onChange={(e) => handleBaseUrlChange(e.target.value)}
                placeholder="https://menusmitra.xyz/uat/2.4.0"
                className="w-full text-xs rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800 outline-none focus:border-primary"
              />
            </div>
          )}

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          {step === 'mobile' ? (
            <form onSubmit={handleMobileSubmit} className="space-y-5">
              <div>
                <label htmlFor="staff-mobile" className="block text-sm font-medium text-paragraph mb-2">
                  <span className="text-red-500">*</span> Registered Mobile Number
                </label>
                <div
                  style={{ backgroundColor: '#ffffff', border: '1px solid #d1d5db' }}
                  className="flex items-center gap-2.5 rounded-[48px] py-2.5 px-5"
                >
                  <Phone className="w-4 h-4 shrink-0" color="#9ca3af" />
                  <input
                    id="staff-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => {
                      setMobile(e.target.value.replace(/\D/g, '').slice(0, 10));
                      if (error) setError('');
                    }}
                    placeholder="10-digit mobile number"
                    style={{
                      border: 'none',
                      outline: 'none',
                      backgroundColor: 'transparent',
                      width: '100%',
                      color: '#111827',
                    }}
                    className="text-sm placeholder:text-paragraph-light"
                    autoFocus
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={!isMobileValid || isSubmitting}
                className="btn w-full text-center disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Checking account...' : 'Continue'}
              </button>
            </form>
          ) : (
            <form onSubmit={handlePinSubmit} className="space-y-5">
              <div className="flex items-center justify-between text-xs bg-gray-50 border border-gray-200 rounded-lg px-3.5 py-2.5">
                <div>
                  <span className="text-gray-500">Mobile:</span>{' '}
                  <span className="font-semibold text-gray-800">+91 {mobile}</span>
                  {detectedRole && (
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 capitalize font-medium">
                      {detectedRole}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStep('mobile');
                    setPin('');
                    setError('');
                  }}
                  className="inline-flex items-center gap-1 text-primary font-medium hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Change
                </button>
              </div>

              <div>
                <label htmlFor="staff-pin" className="block text-sm font-medium text-paragraph mb-2">
                  <span className="text-red-500">*</span> 4-Digit PIN
                </label>
                <div
                  style={{ backgroundColor: '#ffffff', border: '1px solid #d1d5db' }}
                  className="flex items-center gap-2.5 rounded-[48px] py-2.5 px-5"
                >
                  <Lock className="w-4 h-4 shrink-0" color="#9ca3af" />
                  <input
                    id="staff-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pin}
                    onChange={(e) => {
                      setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                      if (error) setError('');
                    }}
                    placeholder="Enter 4-digit PIN"
                    style={{
                      border: 'none',
                      outline: 'none',
                      backgroundColor: 'transparent',
                      width: '100%',
                      color: '#111827',
                    }}
                    className="text-sm placeholder:text-paragraph-light tracking-[0.35em]"
                    autoFocus
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={!isPinValid || isSubmitting}
                className="btn w-full text-center disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
