import React, { useRef, useState } from 'react';
import {
  X,
  Settings,
  Download,
  Upload,
  Trash2,
  AlertTriangle,
  FileText,
  FileSpreadsheet,
  Copy,
  Printer,
} from 'lucide-react';
import { DateFormat, PantryItem } from '../../types';
import { useSettings } from '../../hooks/useSettings';
import {
  exportItemsAsJson,
  exportItemsAsCsv,
  exportRestockAsCsv,
  exportParlourAsExcel,
  copyItemsAsSpreadsheetTsv,
  parseJsonBackup,
  applyBackupRestore,
  ParsedBackupResult,
  RestoreMode,
} from '../../utils/exportImport';
import { db } from '../../db/database';
import { reSeedSampleData, clearSampleData } from '../../db/sampleData';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: PantryItem[];
}

const CURRENCIES = [
  { symbol: '₹', name: 'INR (₹)' },
  { symbol: '$', name: 'USD ($)' },
  { symbol: '€', name: 'EUR (€)' },
  { symbol: '£', name: 'GBP (£)' },
  { symbol: '¥', name: 'JPY / CNY (¥)' },
  { symbol: 'A$', name: 'AUD (A$)' },
  { symbol: 'C$', name: 'CAD (C$)' },
];

const DATE_FORMATS: { format: DateFormat; label: string; example: string }[] = [
  { format: 'DD/MM/YYYY', label: 'Day/Month/Year', example: '28/10/2026' },
  { format: 'MM/DD/YYYY', label: 'Month/Day/Year', example: '10/28/2026' },
  { format: 'YYYY-MM-DD', label: 'ISO Format', example: '2026-10-28' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  items,
}) => {
  const { settings, updateSetting } = useSettings();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [restoreMode, setRestoreMode] = useState<RestoreMode>('merge');
  const [pendingRestore, setPendingRestore] = useState<{
    fileName: string;
    parsed: ParsedBackupResult;
  } | null>(null);
  const [importStatus, setImportStatus] = useState<{ message: string; isError: boolean } | null>(
    null
  );
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  if (!isOpen) return null;

  const handleCurrencyChange = async (currency: string) => {
    await updateSetting({ currency });
  };

  const handleReminderDaysChange = async (days: number) => {
    await updateSetting({ reminderDaysBefore: days });
  };

  const handleDateFormatChange = async (dateFormat: DateFormat) => {
    await updateSetting({ dateFormat });
  };

  const handleExportJson = async () => {
    const audits = await db.audits.orderBy('completedAt').reverse().toArray();
    exportItemsAsJson(items, settings, audits);
    setImportStatus({
      message: `Exported ${items.length} ice ${items.length === 1 ? 'cream' : 'creams'} to JSON backup.`,
      isError: false,
    });
  };

  const handleExportCsv = () => {
    exportItemsAsCsv(items);
    setImportStatus({
      message: `Exported ${items.length} ice ${items.length === 1 ? 'cream' : 'creams'} to CSV.`,
      isError: false,
    });
  };

  const handleExportExcel = async () => {
    await exportParlourAsExcel(items);
    setImportStatus({
      message: `Exported multi-sheet Excel workbook (.xlsx) for ${items.length} ice ${items.length === 1 ? 'cream' : 'creams'}.`,
      isError: false,
    });
  };

  const handleExportRestockCsv = () => {
    exportRestockAsCsv(items);
    setImportStatus({
      message: 'Exported Need More / Need to Add restock list as CSV.',
      isError: false,
    });
  };

  const handleCopySheetsTsv = async () => {
    const ok = await copyItemsAsSpreadsheetTsv(items);
    setImportStatus({
      message: ok
        ? 'Copied inventory table to clipboard for Excel or Google Sheets.'
        : 'Clipboard access blocked in this browser.',
      isError: !ok,
    });
  };

  const handlePrintReport = () => {
    window.print();
  };

  const finalizeRestore = async (parsed: ParsedBackupResult, mode: RestoreMode) => {
    const res = await applyBackupRestore(parsed, { mode, restoreSettings: true });
    if (res.success) {
      const skippedNote =
        res.skippedCount && res.skippedCount > 0
          ? ` (${res.skippedCount} invalid ${res.skippedCount === 1 ? 'entry' : 'entries'} skipped)`
          : '';
      const actionVerb = mode === 'replace' ? 'Restored' : 'Merged';
      setImportStatus({
        message: `${actionVerb} ${res.count} ice ${res.count === 1 ? 'cream' : 'creams'}${skippedNote}.`,
        isError: false,
      });
    } else {
      setImportStatus({
        message: res.error || 'Failed to restore JSON backup.',
        isError: true,
      });
    }
    setPendingRestore(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportStatus(null);
    setPendingRestore(null);

    try {
      const text = await file.text();
      const parsed = parseJsonBackup(text);

      if (!parsed.success) {
        setImportStatus({
          message: parsed.error || 'Invalid JSON backup file.',
          isError: true,
        });
      } else if (restoreMode === 'replace' && items.length > 0) {
        setPendingRestore({ fileName: file.name, parsed });
      } else {
        await finalizeRestore(parsed, restoreMode);
      }
    } catch {
      setImportStatus({ message: 'Unable to read the selected file.', isError: true });
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDeleteAllData = async () => {
    await db.items.clear();
    await updateSetting({ sampleDataSeeded: false });
    setShowDeleteConfirm(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 border border-[#E2E8F0] shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-slate-100 text-[#334155]">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">Parlour Settings &amp; Backup</h3>
              <p className="text-xs text-[#64748B]">Layout, preferences, and Amul ice cream data</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-[#64748B] hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-4 space-y-5">
          {/* 0. Layout Mode */}
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-2">
              Display Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateSetting({ viewMode: 'mobile' })}
                className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-semibold transition active:scale-95 ${
                  settings.viewMode === 'mobile'
                    ? 'bg-[#1E293B] text-white'
                    : 'bg-slate-50 text-[#0F172A] border border-[#E2E8F0] hover:bg-slate-100'
                }`}
              >
                Mobile Mode
              </button>
              <button
                type="button"
                onClick={() => updateSetting({ viewMode: 'desktop' })}
                className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-semibold transition active:scale-95 ${
                  settings.viewMode !== 'mobile'
                    ? 'bg-[#1E293B] text-white'
                    : 'bg-slate-50 text-[#0F172A] border border-[#E2E8F0] hover:bg-slate-100'
                }`}
              >
                Desktop Mode
              </button>
            </div>
          </div>

          {/* 1. Currency */}
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-2">
              Currency Symbol
            </label>
            <div className="grid grid-cols-4 gap-2">
              {CURRENCIES.map((c) => (
                <button
                  key={c.symbol}
                  onClick={() => handleCurrencyChange(c.symbol)}
                  className={`min-h-[40px] py-2 px-1 rounded-xl text-xs font-semibold transition active:scale-95 ${
                    settings.currency === c.symbol
                      ? 'bg-[#1E293B] text-white'
                      : 'bg-slate-50 text-[#0F172A] border border-[#E2E8F0] hover:bg-slate-100'
                  }`}
                >
                  {c.symbol}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Expiry Reminder Days Window */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-[#0F172A]">
                Reminder Window
              </label>
              <span className="text-xs font-semibold text-[#334155] tabular-nums">
                {settings.reminderDaysBefore} days before
              </span>
            </div>
            <div className="flex gap-2">
              {[1, 2, 3, 5, 7].map((days) => (
                <button
                  key={days}
                  onClick={() => handleReminderDaysChange(days)}
                  className={`flex-1 min-h-[40px] py-2 rounded-xl text-xs font-semibold transition active:scale-95 tabular-nums ${
                    settings.reminderDaysBefore === days
                      ? 'bg-[#1E293B] text-white'
                      : 'bg-slate-50 text-[#0F172A] border border-[#E2E8F0] hover:bg-slate-100'
                  }`}
                >
                  {days}d
                </button>
              ))}
            </div>
          </div>

          {/* 3. Date Format */}
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-2">
              Date Format
            </label>
            <div className="space-y-1.5">
              {DATE_FORMATS.map((df) => (
                <label
                  key={df.format}
                  className={`flex items-center justify-between p-2.5 rounded-xl border text-xs font-medium cursor-pointer transition ${
                    settings.dateFormat === df.format
                      ? 'bg-slate-100 border-slate-300 text-[#0F172A] font-semibold'
                      : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="dateFormat"
                      checked={settings.dateFormat === df.format}
                      onChange={() => handleDateFormatChange(df.format)}
                      className="text-[#1E293B] focus:ring-slate-400"
                    />
                    <span>{df.label}</span>
                  </div>
                  <span className="text-[#64748B] font-mono text-[11px]">{df.example}</span>
                </label>
              ))}
            </div>
          </div>

          {/* 4. Backup & Export / Import */}
          <div className="pt-3 border-t border-[#E2E8F0]">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold text-[#0F172A]">
                Backup &amp; Restore
              </h4>
              <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
                {items.length} ice {items.length === 1 ? 'cream' : 'creams'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-2.5">
              <button
                type="button"
                onClick={handleExportExcel}
                className="min-h-[44px] py-2.5 px-3 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white font-semibold text-xs transition flex items-center justify-center gap-1.5 active:scale-95 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export Excel (.xlsx)</span>
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="min-h-[44px] py-2.5 px-3 rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50 font-medium text-xs transition flex items-center justify-center gap-1.5 active:scale-95 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-[#334155]" />
                <span>Export CSV (.csv)</span>
              </button>

              <button
                type="button"
                onClick={handleExportRestockCsv}
                className="min-h-[42px] py-2 px-3 rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50 font-medium text-xs transition flex items-center justify-center gap-1.5 active:scale-95 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-[#334155]" />
                <span>Restock CSV</span>
              </button>

              <button
                type="button"
                onClick={handleCopySheetsTsv}
                className="min-h-[42px] py-2 px-3 rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50 font-medium text-xs transition flex items-center justify-center gap-1.5 active:scale-95 whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5 text-[#334155]" />
                <span>Copy for Sheets</span>
              </button>

              <button
                type="button"
                onClick={handleExportJson}
                className="min-h-[42px] py-2 px-3 rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50 font-medium text-xs transition flex items-center justify-center gap-1.5 active:scale-95 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#334155]" />
                <span>Backup JSON</span>
              </button>

              <button
                type="button"
                onClick={handlePrintReport}
                className="min-h-[42px] py-2 px-3 rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50 font-medium text-xs transition flex items-center justify-center gap-1.5 active:scale-95 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-[#334155]" />
                <span>Print / PDF</span>
              </button>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-[#E2E8F0] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#64748B]">
                  Restore Mode
                </span>
                <div className="inline-flex rounded-lg bg-white border border-[#E2E8F0] p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRestoreMode('merge');
                      setPendingRestore(null);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                      restoreMode === 'merge'
                        ? 'bg-[#1E293B] text-white'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    Merge
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRestoreMode('replace');
                      setPendingRestore(null);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                      restoreMode === 'replace'
                        ? 'bg-[#1E293B] text-white'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    Replace
                  </button>
                </div>
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                  id="json-import-input"
                />
                <label
                  htmlFor="json-import-input"
                  className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 border border-[#E2E8F0] text-[#0F172A] font-medium text-xs transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Upload className="w-3.5 h-3.5 text-[#334155]" />
                  <span>Import JSON Backup</span>
                </label>
              </div>

              {pendingRestore && (
                <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] space-y-2 text-xs">
                  <p className="font-semibold text-[#0F172A]">
                    Replace {items.length} existing ice {items.length === 1 ? 'cream' : 'creams'}?
                  </p>
                  <p className="text-[11px] text-[#64748B] leading-relaxed">
                    Restoring <span className="font-medium text-[#0F172A]">{pendingRestore.fileName}</span> ({pendingRestore.parsed.items.length} ice{' '}
                    {pendingRestore.parsed.items.length === 1 ? 'cream' : 'creams'}) will clear your current freezer records first.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingRestore(null)}
                      className="flex-1 min-h-[40px] py-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-[#0F172A] font-semibold text-xs transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => finalizeRestore(pendingRestore.parsed, 'replace')}
                      className="flex-1 min-h-[40px] py-2 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white font-semibold text-xs transition"
                    >
                      Replace &amp; Restore
                    </button>
                  </div>
                </div>
              )}

              {importStatus && (
                <p
                  className={`text-xs font-medium ${
                    importStatus.isError ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {importStatus.message}
                </p>
              )}
            </div>
          </div>

          {/* 5. Sample Data & Reset */}
          <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
            <h4 className="text-xs font-semibold text-[#0F172A] mb-2">
              Data Management
            </h4>

            <div className="flex gap-2">
              <button
                onClick={async () => {
                  await reSeedSampleData();
                  setImportStatus({ message: 'Sample data re-seeded successfully!', isError: false });
                }}
                className="flex-1 min-h-[40px] py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-[#0F172A] font-medium text-xs transition"
              >
                Re-seed 8 Samples
              </button>
              <button
                onClick={async () => {
                  await clearSampleData();
                  setImportStatus({ message: 'Sample data cleared successfully!', isError: false });
                }}
                className="flex-1 min-h-[40px] py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-[#0F172A] font-medium text-xs transition"
              >
                Clear Samples
              </button>
            </div>

            {!showDeleteConfirm ? (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs border border-rose-200 transition flex items-center justify-center gap-1.5 active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete All Parlour Data</span>
              </button>
            ) : (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2 text-xs text-rose-800">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Are you sure? This action cannot be undone.</span>
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => setShowDeleteConfirm(false)}
                    className="flex-1 min-h-[40px] py-2 rounded-xl bg-white border border-rose-200 text-[#0F172A] font-semibold text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleDeleteAllData}
                    className="flex-1 min-h-[40px] py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-semibold text-xs"
                  >
                    Yes, Wipe Everything
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
