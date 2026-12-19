import React, { useEffect, useRef, useState } from 'react';
import { Check, CloudUpload, ImagePlus, Link2, Sparkles, Upload, X } from 'lucide-react';
import { auth } from '../lib/firebase';
import {
  compressAndUploadCoverToFirestore,
  fetchLiveOfficialCover,
} from '../lib/releaseCovers';
import {
  BLUEPRINT_LIMITS,
  CATEGORY_LABELS,
  FLUENT_COVER_PRESETS,
  formatBytes,
  validateReleaseForm,
  type DeliveryType,
  type ReleaseCategory,
  type ReleaseFormValues,
  type ReleaseItem,
} from '../types/release';
import { ReleaseCoverImage } from './ReleaseCoverImage';

interface UploadReleaseModalProps {
  open: boolean;
  editingRelease: ReleaseItem | null;
  focusCoverSection?: boolean;
  saving: boolean;
  onClose: () => void;
  onSubmit: (values: ReleaseFormValues, existingId?: string) => Promise<void>;
}

const DEFAULT_FORM: ReleaseFormValues = {
  title: '',
  category: 'apps',
  summary: '',
  version: 'v1.0.0',
  targetOs: 'Windows 10 / 11 (64-bit)',
  coverImageUrl: FLUENT_COVER_PRESETS[0].url,
  deliveryType: 'upload',
  downloadUrl: '',
  fileName: '',
  fileSizeBytes: 0,
  sha256: '',
  featured: false,
};

const MAX_DIRECT_UPLOAD_BYTES = 512 * 1024 * 1024;
const DEFAULT_CHUNK_SIZE_BYTES = 8 * 1024 * 1024;

async function parseJsonSafe<T>(res: Response): Promise<{ data: T | null; rawText: string }> {
  const rawText = await res.text();
  try {
    return { data: JSON.parse(rawText) as T, rawText };
  } catch {
    return { data: null, rawText };
  }
}

export const UploadReleaseModal: React.FC<UploadReleaseModalProps> = ({
  open,
  editingRelease,
  focusCoverSection = false,
  saving,
  onClose,
  onSubmit,
}) => {
  const [form, setForm] = useState<ReleaseFormValues>(DEFAULT_FORM);
  const [sizeMbInput, setSizeMbInput] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [gcsConfigured, setGcsConfigured] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const coverSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setCoverError(null);
    setUploadProgress(0);
    setUploadStatusText('');
    setUploadingFile(false);
    setUploadingCover(false);

    if (editingRelease) {
      setForm({
        title: editingRelease.title,
        category: editingRelease.category,
        summary: editingRelease.summary,
        version: editingRelease.version,
        targetOs: editingRelease.targetOs,
        coverImageUrl: editingRelease.coverImageUrl || FLUENT_COVER_PRESETS[0].url,
        deliveryType: editingRelease.deliveryType,
        downloadUrl: editingRelease.downloadUrl,
        fileName: editingRelease.fileName || '',
        fileSizeBytes: editingRelease.fileSizeBytes || 0,
        sha256: editingRelease.sha256 || '',
        featured: Boolean(editingRelease.featured),
      });
      setSizeMbInput(
        editingRelease.fileSizeBytes > 0
          ? (editingRelease.fileSizeBytes / (1024 * 1024)).toFixed(1)
          : ''
      );
    } else {
      setForm(DEFAULT_FORM);
      setSizeMbInput('');
    }

    if (focusCoverSection) {
      window.setTimeout(() => {
        coverSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 90);
    }

    fetch('/api/storage-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { gcsConfigured?: boolean } | null) => {
        if (data) setGcsConfigured(Boolean(data.gcsConfigured));
      })
      .catch(() => undefined);
  }, [open, editingRelease, focusCoverSection]);

  if (!open) return null;

  const handleCoverUpload = async (file: File) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setCoverError('Please sign in with your owner account before uploading cover artwork.');
      return;
    }
    if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
      setCoverError('Cover image must be between 1 byte and 5 MB.');
      return;
    }

    setCoverError(null);
    setUploadingCover(true);
    try {
      const permanentCoverUrl = await compressAndUploadCoverToFirestore(file, currentUser.uid);
      setForm((prev) => ({
        ...prev,
        coverImageUrl: permanentCoverUrl,
      }));
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Unable to save cover image.';
      try {
        const parsed = JSON.parse(msg) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {
        // Plain error text
      }
      setCoverError(msg);
    } finally {
      setUploadingCover(false);
    }
  };

  const handleAutoFindCover = async () => {
    const titleInput = form.title.trim();
    const urlInput = form.downloadUrl.trim();
    if (!titleInput && !urlInput) {
      setCoverError('Enter a Release Title or Download URL first so we can locate its official logo or cover.');
      return;
    }

    setCoverError(null);
    setUploadingCover(true);
    try {
      const found = await fetchLiveOfficialCover(titleInput, urlInput);
      if (!found) {
        setCoverError(`Could not find an official web cover for "${titleInput || urlInput}". Try uploading an image from your PC.`);
      } else {
        setForm((prev) => ({ ...prev, coverImageUrl: found }));
      }
    } catch {
      setCoverError('Failed to look up official cover artwork.');
    } finally {
      setUploadingCover(false);
    }
  };

  const sendBinaryChunk = (
    url: string,
    token: string,
    blob: Blob,
    onProgress: (loadedBytes: number) => void
  ): Promise<{ ok: boolean; status: number; error?: string }> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable) {
          onProgress(evt.loaded);
        }
      };

      xhr.onload = () => {
        let errorMessage: string | undefined;
        try {
          const parsed = JSON.parse(xhr.responseText) as { error?: string };
          if (parsed.error) errorMessage = parsed.error;
        } catch {
          // Non-JSON proxy response (e.g., 413 / 502 / 504 HTML)
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({ ok: true, status: xhr.status });
        } else {
          resolve({
            ok: false,
            status: xhr.status,
            error: errorMessage || `Upload failed with server status ${xhr.status}.`,
          });
        }
      };

      xhr.onerror = () => reject(new Error('Network error while transferring file chunk.'));
      xhr.send(blob);
    });
  };

  const handleFileUpload = async (file: File) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setErrorMsg('Please sign in with your owner account before uploading.');
      return;
    }

    if (file.size <= 0) {
      setErrorMsg('Selected file is empty (0 bytes).');
      return;
    }

    if (file.size > MAX_DIRECT_UPLOAD_BYTES) {
      setErrorMsg(
        `${file.name} (${formatBytes(file.size)}) exceeds the 512 MB direct upload limit. Switch to External / GCS Link for larger packages.`
      );
      return;
    }

    setErrorMsg(null);
    setUploadingFile(true);
    setUploadProgress(0);
    setUploadStatusText(`Preparing ${formatBytes(file.size)}...`);

    let uploadId: string | null = null;
    let idToken = await currentUser.getIdToken();

    try {
      const totalChunks = Math.ceil(file.size / DEFAULT_CHUNK_SIZE_BYTES);
      const initRes = await fetch('/api/upload/init', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          fileName: file.name,
          fileSizeBytes: file.size,
          mimeType: file.type || 'application/octet-stream',
          totalChunks,
        }),
      });

      const initParsed = await parseJsonSafe<{
        uploadId?: string;
        chunkSizeBytes?: number;
        error?: string;
      }>(initRes);

      if (!initRes.ok || !initParsed.data?.uploadId) {
        throw new Error(
          initParsed.data?.error ||
            `Unable to initialize upload (HTTP ${initRes.status}).`
        );
      }

      uploadId = initParsed.data.uploadId;
      const chunkSize = initParsed.data.chunkSizeBytes || DEFAULT_CHUNK_SIZE_BYTES;

      for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex += 1) {
        const start = chunkIndex * chunkSize;
        const end = Math.min(file.size, start + chunkSize);
        const chunkBlob = file.slice(start, end);
        const chunkUrl = `/api/upload/chunk/${uploadId}/${chunkIndex}`;

        let chunkResult = await sendBinaryChunk(chunkUrl, idToken, chunkBlob, (loaded) => {
          const uploadedSoFar = Math.min(file.size, start + loaded);
          const pct = Math.min(98, Math.round((uploadedSoFar / file.size) * 98));
          setUploadProgress(pct);
          setUploadStatusText(
            `Uploading ${pct}% · ${formatBytes(uploadedSoFar)} / ${formatBytes(file.size)}`
          );
        });

        // Automatic 1-time retry on expired Firebase token (401) or transient proxy hiccup (502/503/504)
        if (!chunkResult.ok && (chunkResult.status === 401 || chunkResult.status >= 502)) {
          if (chunkResult.status === 401) {
            idToken = await currentUser.getIdToken(true);
          } else {
            await new Promise((r) => window.setTimeout(r, 900));
          }
          chunkResult = await sendBinaryChunk(chunkUrl, idToken, chunkBlob, (loaded) => {
            const uploadedSoFar = Math.min(file.size, start + loaded);
            const pct = Math.min(98, Math.round((uploadedSoFar / file.size) * 98));
            setUploadProgress(pct);
            setUploadStatusText(
              `Uploading ${pct}% · ${formatBytes(uploadedSoFar)} / ${formatBytes(file.size)}`
            );
          });
        }

        if (!chunkResult.ok) {
          throw new Error(chunkResult.error || `Chunk ${chunkIndex + 1} failed.`);
        }
      }

      setUploadProgress(99);
      setUploadStatusText('Finalizing package & computing SHA-256...');

      const completeRes = await fetch(`/api/upload/complete/${uploadId}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });

      const completeParsed = await parseJsonSafe<{
        downloadUrl?: string;
        fileName?: string;
        fileSizeBytes?: number;
        sha256?: string;
        error?: string;
      }>(completeRes);

      if (!completeRes.ok || !completeParsed.data?.downloadUrl) {
        throw new Error(
          completeParsed.data?.error ||
            `Failed to finalize uploaded package (HTTP ${completeRes.status}).`
        );
      }

      setUploadProgress(100);
      setUploadStatusText('Upload complete');

      const completed = completeParsed.data;
      setForm((prev) => ({
        ...prev,
        deliveryType: 'upload',
        downloadUrl: completed.downloadUrl!,
        fileName: completed.fileName || file.name,
        fileSizeBytes: completed.fileSizeBytes ?? file.size,
        sha256: completed.sha256 || '',
        title:
          prev.title ||
          file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80),
      }));
    } catch (err) {
      if (uploadId) {
        fetch(`/api/upload/abort/${uploadId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${idToken}` },
        }).catch(() => undefined);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload file.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDeliveryTab = (mode: DeliveryType) => {
    setErrorMsg(null);
    setForm((prev) => ({
      ...prev,
      deliveryType: mode,
      downloadUrl: prev.deliveryType === mode ? prev.downloadUrl : '',
      sha256: prev.deliveryType === mode ? prev.sha256 : '',
    }));
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const computedBytes =
      form.deliveryType === 'url' && sizeMbInput.trim() !== ''
        ? Math.max(0, Math.round(Number(sizeMbInput) * 1024 * 1024))
        : form.fileSizeBytes;

    const payload: ReleaseFormValues = {
      ...form,
      title: form.title.trim(),
      summary: form.summary.trim(),
      version: form.version.trim(),
      targetOs: form.targetOs.trim(),
      downloadUrl: form.downloadUrl.trim(),
      fileName: form.fileName.trim(),
      fileSizeBytes: Number.isFinite(computedBytes) ? computedBytes : 0,
      sha256: form.sha256.trim(),
      coverImageUrl: form.coverImageUrl.trim(),
    };

    const validationError = validateReleaseForm(payload);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    try {
      await onSubmit(payload, editingRelease?.id);
      onClose();
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Failed to save release.';
      try {
        const parsed = JSON.parse(msg) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {
        // Plain error text
      }
      setErrorMsg(msg);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-modal-title"
        className="fluent-acrylic-elevated w-full max-w-2xl rounded-2xl overflow-hidden my-auto animate-panel-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-4">
          <div>
            <h2 id="upload-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
              {editingRelease ? 'Edit Release' : 'Upload Windows 64-Bit Release'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {gcsConfigured
                ? 'Uploads stream directly to your configured Google Cloud Storage bucket.'
                : 'Upload directly to the app server or paste an external / GCS download URL.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload dialog"
            className="rounded-lg border border-slate-300 dark:border-white/10 bg-slate-100 dark:bg-white/[0.04] hover:bg-slate-200 dark:hover:bg-white/[0.08] p-2 text-slate-600 dark:text-slate-300 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-400/35 dark:border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-200"
            >
              {errorMsg}
            </div>
          )}

          {/* Delivery Mode Toggle */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Delivery Method
            </label>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100 dark:bg-white/[0.03] p-1">
              <button
                type="button"
                onClick={() => handleDeliveryTab('upload')}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 px-3 text-xs font-medium transition-colors ${
                  form.deliveryType === 'upload'
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/[0.05]'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                Upload File
              </button>
              <button
                type="button"
                onClick={() => handleDeliveryTab('url')}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 px-3 text-xs font-medium transition-colors ${
                  form.deliveryType === 'url'
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/[0.05]'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                External / GCS Link
              </button>
            </div>
          </div>

          {/* File Upload Dropzone or URL Fields */}
          {form.deliveryType === 'upload' ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/20 bg-slate-50/90 dark:bg-white/[0.02] p-5 text-center space-y-3">
              <CloudUpload className="mx-auto w-7 h-7 text-[#6D28D9] dark:text-[#C084FC]" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  {form.fileName
                    ? `Attached: ${form.fileName} (${formatBytes(form.fileSizeBytes)})`
                    : 'Select a Windows 64-bit archive, executable, or config'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Max 512 MB · SHA-256 checksum is calculated automatically
                </p>
              </div>

              {uploadingFile && (
                <div className="max-w-sm mx-auto space-y-1.5">
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#7C3AED] dark:bg-[#C084FC] transition-all duration-150"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[#6D28D9] dark:text-[#C084FC]">
                    {uploadStatusText || `Uploading ${uploadProgress}%`}
                  </div>
                </div>
              )}

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.06] hover:bg-slate-100 dark:hover:bg-white/[0.12] px-4 py-2 text-xs font-medium text-slate-800 dark:text-white transition-colors">
                <Upload className="w-3.5 h-3.5" />
                {form.fileName ? 'Replace File' : 'Choose File'}
                <input
                  type="file"
                  className="hidden"
                  disabled={uploadingFile}
                  onChange={(e) => {
                    const selected = e.target.files?.[0];
                    e.target.value = '';
                    if (selected) handleFileUpload(selected);
                  }}
                />
              </label>

              {form.sha256 && (
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  SHA-256: {form.sha256}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-white/[0.02] p-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  HTTPS Download URL (Google Cloud Storage, Drive, GitHub, etc.)
                </label>
                <input
                  type="url"
                  required
                  value={form.downloadUrl}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, downloadUrl: e.target.value }))
                  }
                  placeholder="https://storage.googleapis.com/your-bucket/mod-x64.zip"
                  maxLength={BLUEPRINT_LIMITS.DOWNLOAD_URL_MAX}
                  className="w-full rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#14161A] px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Display Filename (optional)
                  </label>
                  <input
                    type="text"
                    value={form.fileName}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, fileName: e.target.value }))
                    }
                    placeholder="MyMod-Win64.zip"
                    maxLength={BLUEPRINT_LIMITS.FILE_NAME_MAX}
                    className="w-full rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#14161A] px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    File Size in MB (optional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={sizeMbInput}
                    onChange={(e) => setSizeMbInput(e.target.value)}
                    placeholder="128.5"
                    className="w-full rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#14161A] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  SHA-256 Checksum (optional 64-char hex)
                </label>
                <input
                  type="text"
                  value={form.sha256}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, sha256: e.target.value }))
                  }
                  placeholder="Optional 64-character hex digest"
                  maxLength={64}
                  className="w-full rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#14161A] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Core Release Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Release Title
              </label>
              <input
                type="text"
                required
                minLength={BLUEPRINT_LIMITS.TITLE_MIN}
                maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g., LuaTools or Project Lightning"
                className="w-full rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#14161A] px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    category: e.target.value as ReleaseCategory,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#14161A] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none"
              >
                {BLUEPRINT_LIMITS.CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Version
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.VERSION_MAX}
                value={form.version}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, version: e.target.value }))
                }
                placeholder="v1.0.0"
                className="w-full rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#14161A] px-3 py-2 text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Target Windows 64-Bit Environment
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.TARGET_OS_MAX}
                value={form.targetOs}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, targetOs: e.target.value }))
                }
                placeholder="Windows 10 / 11 (64-bit)"
                className="w-full rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#14161A] px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Description &amp; Notes
              </label>
              <textarea
                rows={4}
                required
                minLength={BLUEPRINT_LIMITS.SUMMARY_MIN}
                maxLength={BLUEPRINT_LIMITS.SUMMARY_MAX}
                value={form.summary}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, summary: e.target.value }))
                }
                placeholder="Describe compatibility, installation steps, or changelog highlights..."
                className="w-full rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#14161A] px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none"
              />
            </div>
          </div>

          {/* Cover Artwork Picker, PC Upload & HTTPS URL */}
          <div
            ref={coverSectionRef}
            className={`space-y-3 rounded-xl border p-4 transition-colors ${
              focusCoverSection
                ? 'border-[#7C3AED] dark:border-[#C084FC]/70 bg-purple-500/[0.08] ring-1 ring-[#7C3AED]/40 dark:ring-[#C084FC]/45'
                : 'border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-white/[0.02]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-medium text-slate-800 dark:text-slate-200">
                Cover Artwork (Official Logo, PC Upload, or HTTPS Link)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={uploadingCover}
                  onClick={() => void handleAutoFindCover()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/45 bg-purple-500/15 hover:bg-purple-500/25 px-3 py-1.5 text-xs font-medium text-[#6D28D9] dark:text-[#E9D5FF] transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Auto-Find Official Logo
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-1.5 text-xs font-medium text-white transition-colors">
                  <ImagePlus className="w-3.5 h-3.5" />
                  {uploadingCover ? 'Working...' : 'Upload Image from PC'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    disabled={uploadingCover}
                    onChange={(e) => {
                      const selected = e.target.files?.[0];
                      e.target.value = '';
                      if (selected) void handleCoverUpload(selected);
                    }}
                  />
                </label>
              </div>
            </div>

            {coverError && (
              <div className="rounded-lg border border-red-400/35 dark:border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-200">
                {coverError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-5 relative aspect-[16/9] rounded-lg overflow-hidden border border-slate-300 dark:border-white/15 bg-slate-200 dark:bg-[#101216] flex items-center justify-center">
                {form.coverImageUrl ? (
                  <ReleaseCoverImage
                    coverImageUrl={form.coverImageUrl}
                    title={form.title}
                    category={form.category}
                    downloadUrl={form.downloadUrl}
                    alt="Selected cover preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 px-3 text-center">
                    No valid image preview
                  </span>
                )}
              </div>

              <div className="sm:col-span-7 space-y-1.5">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Or Paste HTTPS Image URL
                </label>
                <input
                  type="text"
                  value={form.coverImageUrl}
                  onChange={(e) => {
                    setCoverError(null);
                    setForm((prev) => ({ ...prev, coverImageUrl: e.target.value }));
                  }}
                  placeholder="https://example.com/cover.jpg"
                  maxLength={BLUEPRINT_LIMITS.COVER_URL_MAX}
                  className="w-full rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#14161A] px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Click Auto-Find Official Logo for real app/game covers, upload from your PC, or paste an https:// URL.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              {FLUENT_COVER_PRESETS.map((preset) => {
                const selected = form.coverImageUrl === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setCoverError(null);
                      setForm((prev) => ({ ...prev, coverImageUrl: preset.url }));
                    }}
                    className={`relative rounded-lg overflow-hidden border text-left transition-colors ${
                      selected
                        ? 'border-[#7C3AED] dark:border-[#C084FC] ring-1 ring-[#7C3AED] dark:ring-[#C084FC]'
                        : 'border-slate-300 dark:border-white/10 hover:border-slate-400 dark:hover:border-white/25'
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-14 object-contain bg-[#0E1017] p-0.5"
                    />
                    <div className="px-2 py-1 text-[11px] text-slate-800 dark:text-slate-200 bg-white/95 dark:bg-[#14161A]/90 truncate flex items-center justify-between gap-1">
                      <span className="truncate">{preset.label}</span>
                      {selected && <Check className="w-3 h-3 text-[#6D28D9] dark:text-[#C084FC] shrink-0" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Featured Spotlight Toggle */}
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, featured: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 dark:border-white/20 bg-white dark:bg-[#14161A] accent-[#7C3AED]"
            />
            <span className="text-sm text-slate-700 dark:text-slate-200">
              Pin as Featured Spotlight release at the top of the hub
            </span>
          </label>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-200 dark:border-white/[0.08] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingFile}
              className="rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-5 py-2 text-sm font-medium text-white transition-colors disabled:opacity-50"
            >
              {saving
                ? 'Publishing...'
                : editingRelease
                  ? 'Save Changes'
                  : 'Publish Release'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
