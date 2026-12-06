import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { createWorker } from 'tesseract.js';
import {
  AlertCircle,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Mail,
  Radar,
  Upload,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { enrichWithGemini, runDeterministicAnalysis } from '../lib/scannerEngine';
import type { ScanMode } from '../types/database';

const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB

export function ScannerPage() {
  const { user, settings } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [mode, setMode] = useState<ScanMode>(settings?.default_scan_mode || 'text');
  const [textInput, setTextInput] = useState('');
  const [emailSender, setEmailSender] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME.has(file.type)) {
      setError('Unsupported file type. Only PNG, JPEG, and WEBP screenshots are allowed.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('File size exceeds the 5 MB limit.');
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setError(null);
    setStatusMessage(null);

    let combinedInput = textInput.trim();

    if (mode === 'url') {
      if (!combinedInput) {
        setError('Please enter a URL or domain to verify.');
        return;
      }
      if (!/^https?:\/\/.+/i.test(combinedInput) && !/^[a-z0-9.-]+\.[a-z]{2,}/i.test(combinedInput)) {
        setError('Please enter a valid URL or domain name (e.g., https://example.com).');
        return;
      }
    } else if (mode === 'email') {
      if (!emailSender.trim() && !combinedInput) {
        setError('Please enter the sender address or email body to analyze.');
        return;
      }
      combinedInput = [
        emailSender.trim() ? `From: ${emailSender.trim()}` : '',
        emailSubject.trim() ? `Subject: ${emailSubject.trim()}` : '',
        combinedInput,
      ]
        .filter(Boolean)
        .join('\n');
    } else if (mode === 'text') {
      if (combinedInput.length < 5) {
        setError('Please enter at least 5 characters of message text.');
        return;
      }
    } else if (mode === 'screenshot') {
      if (!selectedFile) {
        setError('Please select a screenshot image (PNG, JPEG, or WEBP) to upload and scan.');
        return;
      }
    }

    setIsScanning(true);
    let uploadId: string | null = null;

    try {
      // 1. Handle private screenshot upload + OCR
      if (mode === 'screenshot' && selectedFile) {
        setStatusMessage('Running OCR text extraction on screenshot...');
        const worker = await createWorker('eng');
        const {
          data: { text: ocrText },
        } = await worker.recognize(selectedFile);
        await worker.terminate();

        const cleanedOcr = ocrText.trim();
        combinedInput = [cleanedOcr, textInput.trim()].filter(Boolean).join('\n\n') || `[Screenshot: ${selectedFile.name}]`;

        setStatusMessage('Uploading screenshot to private encrypted storage...');
        const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storagePath = `${user.id}/${Date.now()}-${safeName}`;

        const { error: storageErr } = await supabase.storage
          .from('scan-uploads')
          .upload(storagePath, selectedFile, {
            contentType: selectedFile.type,
            upsert: false,
          });

        if (storageErr) {
          throw new Error(`Storage upload failed: ${storageErr.message}`);
        }

        const { data: uploadRow, error: uploadDbErr } = await supabase
          .from('scan_uploads')
          .insert({
            file_name: selectedFile.name,
            storage_path: storagePath,
            mime_type: selectedFile.type,
            file_size: selectedFile.size,
            ocr_text: cleanedOcr || null,
          })
          .select('id')
          .single();

        if (uploadDbErr) {
          throw new Error(`Failed to record upload metadata: ${uploadDbErr.message}`);
        }
        uploadId = uploadRow.id;
      }

      // 2. Deterministic analysis
      setStatusMessage('Running deterministic threat & Scam DNA analysis...');
      const deterministic = runDeterministicAnalysis(mode, combinedInput);

      // 3. Optional Gemini free-tier enrichment
      setStatusMessage('Generating intelligence explanation...');
      const { ai_explanation } = await enrichWithGemini(mode, combinedInput, deterministic);

      // 4. Persist Scan
      setStatusMessage('Saving scan and investigation report...');
      const { data: scanRow, error: scanErr } = await supabase
        .from('scans')
        .insert({
          mode,
          title: deterministic.title,
          raw_input: combinedInput,
          upload_id: uploadId,
          risk_level: deterministic.risk_level,
          risk_score: deterministic.risk_score,
          status: 'completed',
        })
        .select('*')
        .single();

      if (scanErr) {
        throw new Error(`Failed to save scan: ${scanErr.message}`);
      }

      // 5. Persist Investigation Report
      const { data: reportRow, error: reportErr } = await supabase
        .from('investigation_reports')
        .insert({
          scan_id: scanRow.id,
          risk_classification: deterministic.risk_level,
          risk_score: deterministic.risk_score,
          summary: deterministic.summary,
          deterministic_findings: deterministic.deterministic_findings,
          ai_explanation,
          unverified_hypotheses: deterministic.unverified_hypotheses,
          suspicious_phrases: deterministic.suspicious_phrases,
          suspicious_indicators: deterministic.suspicious_indicators,
          detected_tactics: deterministic.detected_tactics,
          extracted_entities: deterministic.extracted_entities,
          entity_relationships: deterministic.entity_relationships,
          recommended_actions: deterministic.recommended_actions,
        })
        .select('id')
        .single();

      if (reportErr) {
        throw new Error(`Failed to save investigation report: ${reportErr.message}`);
      }

      // 6. Create Notification & Activity Log
      const severity =
        deterministic.risk_level === 'critical'
          ? 'critical'
          : deterministic.risk_level === 'high' || deterministic.risk_level === 'medium'
          ? 'warning'
          : 'info';

      await Promise.all([
        supabase.from('notifications').insert({
          title: `${deterministic.risk_level.toUpperCase()} Risk Scan Completed`,
          message: `${deterministic.title} scored ${deterministic.risk_score}/100.`,
          severity,
          related_scan_id: scanRow.id,
        }),
        supabase.from('activity_logs').insert({
          action: `Completed ${mode.toUpperCase()} scan`,
          details: `${deterministic.title} (Score: ${deterministic.risk_score}/100)`,
        }),
      ]);

      // 7. Invalidate user-scoped caches
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['dashboard', user.id] }),
        qc.invalidateQueries({ queryKey: ['scans', user.id] }),
        qc.invalidateQueries({ queryKey: ['reports', user.id] }),
        qc.invalidateQueries({ queryKey: ['uploads', user.id] }),
        qc.invalidateQueries({ queryKey: ['notifications', user.id] }),
        qc.invalidateQueries({ queryKey: ['notifications-unread-count', user.id] }),
      ]);

      navigate(`/reports/${reportRow.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scan failed. Please try again.');
    } finally {
      setIsScanning(false);
      setStatusMessage(null);
    }
  };

  const modes: { id: ScanMode; label: string; icon: typeof FileText }[] = [
    { id: 'text', label: 'Text / SMS', icon: FileText },
    { id: 'url', label: 'URL / Domain', icon: Link2 },
    { id: 'email', label: 'Email', icon: Mail },
    { id: 'screenshot', label: 'Screenshot (OCR)', icon: ImageIcon },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-[22px] font-semibold text-on-surface">Scam Scanner</h1>
        <p className="text-[13px] text-on-surface-variant mt-0.5">
          Submit suspicious messages, URLs, emails, or screenshots for deterministic verification and Scam DNA profiling.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-outline-variant pb-3">
        {modes.map(({ id, label, icon: Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMode(id);
                setError(null);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded text-[13px] font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-primary-container text-on-primary-container'
                  : 'bg-surface-container-low border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3.5 rounded bg-error-container/50 border border-error/40 flex items-start gap-2.5 text-[13px] text-on-error-container">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-error" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleScan}
        className="bg-surface-container-low border border-outline-variant rounded-md p-5 space-y-4"
      >
        {mode === 'email' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-bold text-on-surface-variant mb-1.5">
                Sender email address
              </label>
              <input
                type="text"
                value={emailSender}
                onChange={(e) => setEmailSender(e.target.value)}
                placeholder="e.g. support-alert@gmail.com"
                className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-[13px] font-mono text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[12px] font-bold text-on-surface-variant mb-1.5">
                Email subject
              </label>
              <input
                type="text"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                placeholder="e.g. Urgent: Your KYC verification expires today"
                className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-[13px] text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>
        )}

        {mode === 'screenshot' && (
          <div className="space-y-3">
            <label className="block text-[12px] font-bold text-on-surface-variant">
              Upload screenshot (PNG, JPEG, WEBP — max 5 MB, stored privately)
            </label>
            <label className="flex flex-col items-center justify-center border border-dashed border-outline-variant rounded-md p-6 bg-surface-container-lowest hover:border-primary cursor-pointer transition-colors">
              <Upload className="w-6 h-6 text-primary mb-2" />
              <span className="text-[13px] font-bold text-on-surface">
                {selectedFile ? selectedFile.name : 'Click to select screenshot'}
              </span>
              <span className="text-[12px] text-outline mt-1">
                {selectedFile
                  ? `${(selectedFile.size / 1024).toFixed(1)} KB • ${selectedFile.type}`
                  : 'OCR will automatically extract text for threat analysis'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {previewUrl && (
              <div className="p-2 rounded bg-surface-container-lowest border border-outline-variant inline-block">
                <img
                  src={previewUrl}
                  alt="Selected screenshot preview"
                  className="max-h-48 rounded object-contain"
                />
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block text-[12px] font-bold text-on-surface-variant mb-1.5">
            {mode === 'url'
              ? 'Target URL or domain'
              : mode === 'screenshot'
              ? 'Optional additional context'
              : 'Message or email content'}
          </label>
          {mode === 'url' ? (
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="https://example-kyc-verify.xyz/login"
              className="w-full px-3 py-2.5 rounded bg-surface-container-lowest border border-outline-variant text-[13px] font-mono text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          ) : (
            <textarea
              rows={6}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={
                mode === 'screenshot'
                  ? 'Add any context about where you received this screenshot...'
                  : 'Paste the suspicious SMS, WhatsApp message, job offer, or email body here...'
              }
              className="w-full px-3 py-2.5 rounded bg-surface-container-lowest border border-outline-variant text-[13px] text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="text-[12px] text-outline">
            {statusMessage ? (
              <span className="inline-flex items-center gap-2 text-primary">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {statusMessage}
              </span>
            ) : (
              'All scans are encrypted in transit and isolated to your account.'
            )}
          </div>
          <button
            type="submit"
            disabled={isScanning}
            className="inline-flex items-center gap-2 px-5 py-2 rounded bg-primary-container text-on-primary-container text-[13px] font-bold hover:bg-blue-600 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {isScanning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Radar className="w-4 h-4" />
            )}
            <span>{isScanning ? 'Running verification...' : 'Run verification'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
