'use client';

import React, { useMemo, useRef, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Sparkles,
  UploadCloud,
  XCircle,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
} from 'lucide-react';
import { V24_APP_SOURCE, getV24ApiUrl } from '@/config/api';
import {
  ParsedCsvRow,
  ParsedMenuCsv,
  buildFallbackSampleCsv,
  buildMenuExtractionPrompt,
  downloadTextAsCsv,
  parseMenuCsv,
  serializeMenuCsv,
  validateMenuCsv,
} from '@/lib/menuCsv';
import { StaffSession, extractApiErrorMessage } from '@/lib/staffAuth';
import { OutletListItem } from './OutletAndCategorySelector';

interface BulkUploadSkippedRow {
  row: number | null;
  menu: string | null;
  reason: string;
}

interface BulkUploadCellIssue {
  row: number | null;
  column: string;
  value: string;
  message: string;
}

interface BulkUploadResponse {
  detail: string;
  created_categories: number;
  created_menus: number;
  skipped_rows_count?: number;
  skipped_rows?: BulkUploadSkippedRow[];
  row_warnings_count?: number;
  row_warnings?: BulkUploadCellIssue[];
  invalid_price_cells?: BulkUploadCellIssue[];
  details?: {
    new_categories?: string[];
    new_menus?: string[];
    total_processed?: number;
    encoding_used?: string;
  };
}

interface CsvUploadAndPreviewProps {
  session: StaffSession;
  selectedOutlet: OutletListItem | null;
  onUnauthorized: () => void;
  onUploadComplete?: () => void;
}

const PREVIEW_EDITABLE_COLUMNS = [
  'Menu',
  'Category',
  'Food Type',
  'Spicy Index',
  'Default Price',
  'Portion 1 Name',
  'Portion 1 Price',
  'Portion 2 Name',
  'Portion 2 Price',
  'Discount Type',
  'Discount Value',
  'Shortcut Code',
  'Ingredients',
] as const;

export default function CsvUploadAndPreview({
  session,
  selectedOutlet,
  onUnauthorized,
  onUploadComplete,
}: CsvUploadAndPreviewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [showPrompt, setShowPrompt] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [downloadingSample, setDownloadingSample] = useState(false);

  const [fileName, setFileName] = useState<string>('');
  const [parsedCsv, setParsedCsv] = useState<ParsedMenuCsv | null>(null);
  const [hasLocalEdits, setHasLocalEdits] = useState(false);
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [previewFilter, setPreviewFilter] = useState<'all' | 'issues'>('all');
  const [inputMode, setInputMode] = useState<'file' | 'paste'>('file');
  const [pastedText, setPastedText] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadResult, setUploadResult] = useState<BulkUploadResponse | null>(null);
  const [resultTab, setResultTab] = useState<'skipped' | 'warnings' | 'prices' | 'created'>('skipped');

  const isAdmin = session.role === 'admin';

  const aiPrompt = useMemo(
    () =>
      buildMenuExtractionPrompt({
        outletId: selectedOutlet?.outlet_id,
        outletName: selectedOutlet?.outlet_name,
        outletCode: selectedOutlet?.outlet_code,
      }),
    [selectedOutlet]
  );

  const validation = useMemo(() => {
    if (!parsedCsv) return null;
    return validateMenuCsv(parsedCsv, { isAdmin });
  }, [isAdmin, parsedCsv]);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(aiPrompt);
      setCopiedPrompt(true);
      toast.success('AI System Prompt copied! Paste it with menu photos in ChatGPT or Gemini.');
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      toast.error('Failed to copy prompt.');
    }
  };

  const handleDownloadSample = async () => {
    setDownloadingSample(true);
    try {
      const response = await axios.post(
        getV24ApiUrl('generateSampleBulkCsv', session.apiBaseUrl),
        {
          type: 'menu',
          user_id: session.userId,
          app_source: V24_APP_SOURCE,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.accessToken}`,
          },
          responseType: 'blob',
        }
      );

      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sample_menu_bulk_upload.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Downloaded sample_menu_bulk_upload.csv');
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        onUnauthorized();
        return;
      }
      downloadTextAsCsv('sample_menu_bulk_upload.csv', buildFallbackSampleCsv());
      toast.success('Downloaded local 42-column sample template.');
    } finally {
      setDownloadingSample(false);
    }
  };

  const loadCsvText = (text: string, sourceName: string, originalFile?: File) => {
    const cleaned = text
      .trim()
      .replace(/^```(?:csv)?\s*\r?\n/i, '')
      .replace(/\r?\n```\s*$/i, '');
    const parsed = parseMenuCsv(cleaned);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      toast.error('CSV appears empty or has no data rows.');
      return;
    }
    const fileObj =
      originalFile ||
      new File(['\uFEFF' + cleaned], sourceName, { type: 'text/csv;charset=utf-8' });
    setFileName(sourceName);
    setRawFile(fileObj);
    setParsedCsv(parsed);
    setHasLocalEdits(false);
    setUploadResult(null);
    setPreviewFilter('all');
    toast.success(`Loaded ${parsed.rows.length} row(s) from ${sourceName}`);
  };

  const loadCsvFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv')) {
      toast.error('Please select a .csv file.');
      return;
    }

    try {
      const text = await file.text();
      loadCsvText(text, file.name, file);
    } catch {
      toast.error('Unable to read CSV file.');
    }
  };

  const handleLoadPastedCsv = () => {
    if (!pastedText.trim()) {
      toast.error('Paste the CSV text from ChatGPT or Gemini first.');
      return;
    }
    loadCsvText(pastedText, 'ai_generated_menu.csv');
  };

  const handleCellEdit = (lineNumber: number, column: string, nextValue: string) => {
    setParsedCsv((prev) => {
      if (!prev) return prev;
      const nextHeaders = prev.headers.includes(column) ? prev.headers : [...prev.headers, column];
      const nextRows: ParsedCsvRow[] = prev.rows.map((r) =>
        r.lineNumber === lineNumber
          ? { ...r, values: { ...r.values, [column]: nextValue } }
          : r
      );
      return { headers: nextHeaders, rows: nextRows };
    });
    setHasLocalEdits(true);
  };

  const handleDownloadCurrentCsv = () => {
    if (!parsedCsv) return;
    const csvText = serializeMenuCsv(parsedCsv.headers, parsedCsv.rows);
    downloadTextAsCsv(fileName || 'edited_menu.csv', csvText);
    toast.success('Exported CSV.');
  };

  const handleUpload = async () => {
    if (!selectedOutlet) {
      toast.error('Select an outlet first.');
      return;
    }
    if (!parsedCsv || !rawFile) {
      toast.error('Select a CSV file first.');
      return;
    }
    if (validation && validation.missingRequiredHeaders.length > 0) {
      toast.error(`Missing required CSV header(s): ${validation.missingRequiredHeaders.join(', ')}`);
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const fileToSend = hasLocalEdits
        ? new File(
            ['\uFEFF' + serializeMenuCsv(parsedCsv.headers, parsedCsv.rows)],
            fileName || 'menu_upload.csv',
            { type: 'text/csv;charset=utf-8' }
          )
        : rawFile;

      const formData = new FormData();
      formData.append('file', fileToSend);
      formData.append('outlet_id', String(selectedOutlet.outlet_id));
      formData.append('user_id', String(session.userId));
      formData.append('app_source', V24_APP_SOURCE);

      const response = await axios.post<BulkUploadResponse>(
        getV24ApiUrl('bulkUploadFile', session.apiBaseUrl),
        formData,
        {
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
          },
          onUploadProgress: (evt) => {
            if (evt.total) {
              setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
            }
          },
        }
      );

      setUploadResult(response.data);
      const skippedCount = response.data.skipped_rows_count ?? 0;
      if (skippedCount > 0) {
        setResultTab('skipped');
        toast.success(
          `Uploaded ${response.data.created_menus} menu(s); ${skippedCount} row(s) skipped.`
        );
      } else {
        setResultTab('created');
        toast.success(
          `Successfully imported ${response.data.created_menus} menu(s) into ${selectedOutlet.outlet_name}!`
        );
      }
      onUploadComplete?.();
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        onUnauthorized();
        return;
      }
      toast.error(extractApiErrorMessage(err, 'Bulk upload failed.'), { duration: 7000 });
    } finally {
      setIsUploading(false);
    }
  };

  const handleExportIssuesCsv = () => {
    if (!uploadResult) return;
    const lines = ['Type,Row,ColumnOrMenu,Value,Message'];
    for (const s of uploadResult.skipped_rows || []) {
      lines.push(
        ['Skipped', String(s.row ?? ''), s.menu || '', '', s.reason]
          .map((c) => `"${c.replace(/"/g, '""')}"`)
          .join(',')
      );
    }
    for (const p of uploadResult.invalid_price_cells || []) {
      lines.push(
        ['Invalid Price', String(p.row ?? ''), p.column, p.value, p.message]
          .map((c) => `"${c.replace(/"/g, '""')}"`)
          .join(',')
      );
    }
    for (const w of uploadResult.row_warnings || []) {
      lines.push(
        ['Warning', String(w.row ?? ''), w.column, w.value, w.message]
          .map((c) => `"${c.replace(/"/g, '""')}"`)
          .join(',')
      );
    }
    downloadTextAsCsv(
      `menu_upload_issues_outlet_${selectedOutlet?.outlet_id || 'export'}.csv`,
      lines.join('\r\n')
    );
  };

  const visiblePreviewRows = useMemo(() => {
    if (!parsedCsv) return [];
    if (previewFilter === 'all' || !validation) return parsedCsv.rows;
    return parsedCsv.rows.filter(
      (r) =>
        validation.errorRowLines.has(r.lineNumber) ||
        validation.warningRowLines.has(r.lineNumber)
    );
  }, [parsedCsv, previewFilter, validation]);

  return (
    <div className="space-y-6">
      {/* Step 3: AI System Prompt + Sample CSV */}
      <div className="bg-white rounded-medium p-2.5 shadow-nav">
        <div className="bg-white border border-dashed rounded border-gray-200 p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: '#fff7ed', border: '1px solid #fed7aa' }}
              >
                <Sparkles className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-paragraph mb-1">
                  2. Generate Menu CSV with AI (From Menu Photos)
                </h3>
                <p className="text-xs text-gray-600 mb-0">
                  Copy this compact prompt into ChatGPT or Gemini along with menu photos, then
                  upload the generated 42-column CSV below.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              <button
                type="button"
                onClick={handleDownloadSample}
                disabled={downloadingSample}
                style={{ backgroundColor: '#ffffff', color: '#1f2937', borderColor: '#d1d5db' }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-semibold hover:bg-gray-50 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                {downloadingSample ? 'Downloading...' : 'Sample CSV (42 cols)'}
              </button>

              <button
                type="button"
                onClick={handleCopyPrompt}
                style={{ backgroundColor: '#18181b', color: '#ffffff', borderColor: '#18181b' }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-semibold"
              >
                {copiedPrompt ? (
                  <Check className="w-3.5 h-3.5" color="#4ade80" />
                ) : (
                  <Copy className="w-3.5 h-3.5" color="#ffffff" />
                )}
                <span style={{ color: '#ffffff' }}>
                  {copiedPrompt ? 'Copied Prompt!' : 'Copy AI System Prompt'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowPrompt((v) => !v)}
                style={{ backgroundColor: '#ffffff', color: '#374151', borderColor: '#e5e7eb' }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-full border text-xs font-medium hover:bg-gray-50"
              >
                {showPrompt ? (
                  <>
                    Hide <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    Preview <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>

          {showPrompt && (
            <pre
              style={{
                backgroundColor: '#f8fafc',
                color: '#0f172a',
                border: '1px solid #cbd5e1',
              }}
              className="mt-4 p-4 rounded-xl text-xs font-mono overflow-x-auto whitespace-pre-wrap break-words leading-relaxed max-h-[320px] overflow-y-auto"
            >
              {aiPrompt}
            </pre>
          )}
        </div>
      </div>

      {/* Step 4: Upload, Local Validation & Inline Preview */}
      <div className="bg-white rounded-medium p-2.5 shadow-nav">
        <div className="bg-white border border-dashed rounded border-gray-200 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-bold text-paragraph mb-0">
                3. Validate &amp; Bulk Upload Menu CSV
              </h3>
            </div>
            {parsedCsv && (
              <div className="flex items-center gap-2 flex-wrap">
                {hasLocalEdits && (
                  <span className="text-xs px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-medium">
                    Edited locally
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleDownloadCurrentCsv}
                  className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border border-gray-200 text-gray-700 hover:bg-gray-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
            )}
          </div>

          {/* Input Mode Toggle: Upload CSV File vs Paste CSV Text */}
          <div className="flex items-center gap-2 mb-4">
            <button
              type="button"
              onClick={() => setInputMode('file')}
              style={{
                backgroundColor: inputMode === 'file' ? '#18181b' : '#ffffff',
                color: inputMode === 'file' ? '#ffffff' : '#374151',
                borderColor: inputMode === 'file' ? '#18181b' : '#e5e7eb',
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors"
            >
              <UploadCloud className="w-3.5 h-3.5" color={inputMode === 'file' ? '#ffffff' : '#374151'} />
              <span style={{ color: inputMode === 'file' ? '#ffffff' : '#374151' }}>
                Upload .csv File
              </span>
            </button>
            <button
              type="button"
              onClick={() => setInputMode('paste')}
              style={{
                backgroundColor: inputMode === 'paste' ? '#18181b' : '#ffffff',
                color: inputMode === 'paste' ? '#ffffff' : '#374151',
                borderColor: inputMode === 'paste' ? '#18181b' : '#e5e7eb',
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors"
            >
              <ClipboardPaste className="w-3.5 h-3.5" color={inputMode === 'paste' ? '#ffffff' : '#374151'} />
              <span style={{ color: inputMode === 'paste' ? '#ffffff' : '#374151' }}>
                Paste CSV Text
              </span>
            </button>
          </div>

          {inputMode === 'file' ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) loadCsvFile(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-gray-300 hover:border-primary rounded-xl p-8 text-center cursor-pointer transition-colors bg-gray-50/50"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  if (picked) loadCsvFile(picked);
                  e.target.value = '';
                }}
              />
              <UploadCloud className="w-10 h-10 text-primary mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-gray-800 mb-1">
                {fileName ? `Selected: ${fileName}` : 'Drop your menu .csv file here, or click to browse'}
              </p>
              <p className="text-xs text-gray-500 mb-0">
                Supports UTF-8, UTF-8-BOM, and Windows-1252 CSV files (compact 12-col or full 42-col)
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={7}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste raw CSV text directly from ChatGPT or Gemini here (markdown ```csv fences are auto-stripped)..."
                style={{
                  backgroundColor: '#f8fafc',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                }}
                className="w-full rounded-xl p-3.5 text-xs font-mono outline-none focus:border-primary"
              />
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-gray-500 mb-0">
                  No need for external text-to-CSV websites — paste directly and click Load CSV.
                </p>
                <button
                  type="button"
                  onClick={handleLoadPastedCsv}
                  style={{ backgroundColor: '#18181b', color: '#ffffff' }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold shrink-0"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" color="#ffffff" />
                  <span style={{ color: '#ffffff' }}>Load CSV</span>
                </button>
              </div>
            </div>
          )}

          {/* Local Pre-Validation Summary */}
          {parsedCsv && validation && (
            <div className="mt-6 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl border border-gray-200 bg-gray-50">
                  <p className="text-xs text-gray-500 mb-0.5">Total Rows</p>
                  <p className="text-xl font-bold text-gray-900 mb-0">{parsedCsv.rows.length}</p>
                </div>
                <div className="p-3 rounded-xl border border-green-200 bg-green-50">
                  <p className="text-xs text-green-700 mb-0.5">Ready Rows</p>
                  <p className="text-xl font-bold text-green-800 mb-0">{validation.validRowCount}</p>
                </div>
                <div className="p-3 rounded-xl border border-red-200 bg-red-50">
                  <p className="text-xs text-red-700 mb-0.5">Rows with Errors</p>
                  <p className="text-xl font-bold text-red-800 mb-0">
                    {validation.errorRowLines.size}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-yellow-200 bg-yellow-50">
                  <p className="text-xs text-yellow-800 mb-0.5">Rows with Warnings</p>
                  <p className="text-xl font-bold text-yellow-900 mb-0">
                    {validation.warningRowLines.size}
                  </p>
                </div>
              </div>

              {validation.missingRequiredHeaders.length > 0 && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                  <strong>Missing required column(s):</strong>{' '}
                  {validation.missingRequiredHeaders.join(', ')}. Fix the CSV header before
                  uploading.
                </div>
              )}

              {validation.issues.length > 0 && (
                <div className="border border-yellow-200 rounded-xl bg-yellow-50 p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-yellow-900">
                      Pre-Upload Checks ({validation.issues.length} notice
                      {validation.issues.length === 1 ? '' : 's'})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewFilter((f) => (f === 'all' ? 'issues' : 'all'))
                      }
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      {previewFilter === 'all' ? 'Show issue rows only' : 'Show all rows'}
                    </button>
                  </div>
                  <ul className="space-y-1 max-h-36 overflow-y-auto text-xs text-gray-800 pl-0 list-none mb-0">
                    {validation.issues.slice(0, 25).map((issue, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span
                          className={`px-1.5 py-0.5 rounded font-mono text-[10px] uppercase shrink-0 ${
                            issue.severity === 'error'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-yellow-100 text-yellow-800'
                          }`}
                        >
                          Line {issue.lineNumber}
                        </span>
                        <span>
                          <strong>{issue.menu}</strong>: {issue.message}
                        </span>
                      </li>
                    ))}
                    {validation.issues.length > 25 && (
                      <li className="text-gray-500">
                        + {validation.issues.length - 25} more issues shown in preview below
                      </li>
                    )}
                  </ul>
                </div>
              )}

              {/* Editable Preview Table */}
              <div className="border border-gray-200 rounded-xl overflow-hidden">
                <div className="bg-gray-50 px-4 py-2.5 border-b border-gray-200 flex items-center justify-between text-xs text-gray-600">
                  <span>
                    Interactive Preview (edit cells inline before importing — showing{' '}
                    {Math.min(visiblePreviewRows.length, 100)} of {visiblePreviewRows.length} row
                    {visiblePreviewRows.length === 1 ? '' : 's'})
                  </span>
                </div>
                <div
                  style={{ maxHeight: '380px', overflowX: 'auto', overflowY: 'auto' }}
                >
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-gray-100 sticky top-0 z-10">
                      <tr>
                        <th className="py-2 px-3 border-b border-gray-200 font-semibold text-gray-700">
                          Line
                        </th>
                        {PREVIEW_EDITABLE_COLUMNS.map((col) => (
                          <th
                            key={col}
                            className="py-2 px-3 border-b border-gray-200 font-semibold text-gray-700 whitespace-nowrap"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {visiblePreviewRows.slice(0, 100).map((row) => {
                        const hasErr = validation.errorRowLines.has(row.lineNumber);
                        const hasWarn = !hasErr && validation.warningRowLines.has(row.lineNumber);
                        return (
                          <tr
                            key={row.lineNumber}
                            className={
                              hasErr
                                ? 'bg-red-50'
                                : hasWarn
                                ? 'bg-yellow-50'
                                : 'bg-white'
                            }
                          >
                            <td className="py-1.5 px-3 font-mono text-gray-500 whitespace-nowrap">
                              {row.lineNumber}
                            </td>
                            {PREVIEW_EDITABLE_COLUMNS.map((col) => (
                              <td key={col} className="py-1 px-2 min-w-[120px]">
                                <input
                                  type="text"
                                  value={row.values[col] ?? ''}
                                  onChange={(e) =>
                                    handleCellEdit(row.lineNumber, col, e.target.value)
                                  }
                                  className="w-full px-2 py-1 rounded border border-transparent hover:border-gray-300 focus:border-primary bg-transparent focus:bg-white outline-none text-xs text-gray-800"
                                />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Submit Upload Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                <div className="text-xs text-gray-600">
                  {selectedOutlet ? (
                    <>
                      Target outlet:{' '}
                      <strong className="text-gray-900">{selectedOutlet.outlet_name}</strong>{' '}
                      <span className="font-mono">(ID: {selectedOutlet.outlet_id})</span>
                    </>
                  ) : (
                    <span className="text-red-600 font-medium">
                      Please select a target outlet above before uploading.
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleUpload}
                  disabled={
                    !selectedOutlet ||
                    isUploading ||
                    validation.missingRequiredHeaders.length > 0
                  }
                  className="btn disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUploading
                    ? `Uploading... ${uploadProgress}%`
                    : `Import Menus to Outlet`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Step 5: Import Result Report */}
      {uploadResult && (
        <div className="bg-white rounded-medium p-2.5 shadow-nav">
          <div className="bg-white border border-dashed rounded border-gray-200 p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-6 h-6 text-green-600" />
                <div>
                  <h3 className="text-lg font-bold text-paragraph mb-0">{uploadResult.detail}</h3>
                  <p className="text-xs text-gray-500 mb-0">
                    Processed {uploadResult.details?.total_processed ?? 0} row(s) • Encoding:{' '}
                    <code>{uploadResult.details?.encoding_used || 'utf-8'}</code>
                  </p>
                </div>
              </div>

              {((uploadResult.skipped_rows_count ?? 0) > 0 ||
                (uploadResult.row_warnings_count ?? 0) > 0 ||
                (uploadResult.invalid_price_cells?.length ?? 0) > 0) && (
                <button
                  type="button"
                  onClick={handleExportIssuesCsv}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-gray-300 text-xs font-semibold text-gray-800 hover:bg-gray-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Issues CSV
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-green-50 border border-green-200">
                <p className="text-xs text-green-700 mb-0.5">Created Menus</p>
                <p className="text-2xl font-bold text-green-800 mb-0">
                  {uploadResult.created_menus}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200">
                <p className="text-xs text-blue-700 mb-0.5">Created Categories</p>
                <p className="text-2xl font-bold text-blue-800 mb-0">
                  {uploadResult.created_categories}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200">
                <p className="text-xs text-red-700 mb-0.5">Skipped Rows</p>
                <p className="text-2xl font-bold text-red-800 mb-0">
                  {uploadResult.skipped_rows_count ?? 0}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-yellow-50 border border-yellow-200">
                <p className="text-xs text-yellow-800 mb-0.5">Warnings</p>
                <p className="text-2xl font-bold text-yellow-900 mb-0">
                  {uploadResult.row_warnings_count ?? 0}
                </p>
              </div>
            </div>

            {/* Result Tabs */}
            <div className="flex gap-2 flex-wrap border-b border-gray-200 pb-3">
              {(
                [
                  {
                    id: 'skipped',
                    label: `Skipped Rows (${uploadResult.skipped_rows_count ?? 0})`,
                    icon: XCircle,
                  },
                  {
                    id: 'prices',
                    label: `Invalid Price Cells (${uploadResult.invalid_price_cells?.length ?? 0})`,
                    icon: AlertTriangle,
                  },
                  {
                    id: 'warnings',
                    label: `Warnings (${uploadResult.row_warnings_count ?? 0})`,
                    icon: AlertTriangle,
                  },
                  {
                    id: 'created',
                    label: `Created Menus (${uploadResult.created_menus})`,
                    icon: CheckCircle2,
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = resultTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setResultTab(tab.id)}
                    style={{
                      backgroundColor: active ? '#18181b' : '#ffffff',
                      color: active ? '#ffffff' : '#374151',
                      borderColor: active ? '#18181b' : '#e5e7eb',
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors"
                  >
                    <Icon className="w-3.5 h-3.5" color={active ? '#ffffff' : '#374151'} />
                    <span style={{ color: active ? '#ffffff' : '#374151' }}>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {resultTab === 'skipped' && (
              <div className="overflow-x-auto max-h-64 overflow-y-auto border border-gray-200 rounded-xl">
                {(uploadResult.skipped_rows?.length ?? 0) === 0 ? (
                  <p className="p-4 text-xs text-gray-500 mb-0">No skipped rows.</p>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="py-2 px-3">Row</th>
                        <th className="py-2 px-3">Menu</th>
                        <th className="py-2 px-3">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {uploadResult.skipped_rows?.map((item, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-mono">{item.row ?? '-'}</td>
                          <td className="py-2 px-3 font-medium">{item.menu || '(empty)'}</td>
                          <td className="py-2 px-3 text-red-700">{item.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {resultTab === 'prices' && (
              <div className="overflow-x-auto max-h-64 overflow-y-auto border border-gray-200 rounded-xl">
                {(uploadResult.invalid_price_cells?.length ?? 0) === 0 ? (
                  <p className="p-4 text-xs text-gray-500 mb-0">No invalid price cells.</p>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="py-2 px-3">Row</th>
                        <th className="py-2 px-3">Column</th>
                        <th className="py-2 px-3">Value</th>
                        <th className="py-2 px-3">Message</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {uploadResult.invalid_price_cells?.map((item, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-mono">{item.row ?? '-'}</td>
                          <td className="py-2 px-3 font-medium">{item.column}</td>
                          <td className="py-2 px-3 font-mono">{item.value}</td>
                          <td className="py-2 px-3 text-red-700">{item.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {resultTab === 'warnings' && (
              <div className="overflow-x-auto max-h-64 overflow-y-auto border border-gray-200 rounded-xl">
                {(uploadResult.row_warnings?.length ?? 0) === 0 ? (
                  <p className="p-4 text-xs text-gray-500 mb-0">No warnings.</p>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="py-2 px-3">Row</th>
                        <th className="py-2 px-3">Column</th>
                        <th className="py-2 px-3">Value</th>
                        <th className="py-2 px-3">Message</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {uploadResult.row_warnings?.map((item, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-mono">{item.row ?? '-'}</td>
                          <td className="py-2 px-3 font-medium">{item.column}</td>
                          <td className="py-2 px-3 font-mono">{item.value || '-'}</td>
                          <td className="py-2 px-3 text-yellow-800">{item.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {resultTab === 'created' && (
              <div className="p-4 border border-gray-200 rounded-xl max-h-64 overflow-y-auto">
                {(uploadResult.details?.new_menus?.length ?? 0) === 0 ? (
                  <p className="text-xs text-gray-500 mb-0">No menus created.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {uploadResult.details?.new_menus?.map((menu, idx) => (
                      <span
                        key={idx}
                        className="text-xs px-2.5 py-1 rounded-full bg-green-50 text-green-800 border border-green-200"
                      >
                        {menu}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
