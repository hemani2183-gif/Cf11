import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Storage } from '@google-cloud/storage';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

interface StoredFileMeta {
  fileId: string;
  originalName: string;
  storedFileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  storageBackend: 'local' | 'gcs';
  gcsObjectName?: string;
  uploadedByEmail: string;
  uploadedAt: string;
  downloads: number;
}

interface StoredCoverMeta {
  coverId: string;
  storedFileName: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';
  sizeBytes: number;
  storageBackend: 'local' | 'gcs';
  gcsObjectName?: string;
  uploadedByEmail: string;
  uploadedAt: string;
}

const PORT = Number(process.env.PORT) || 3000;
const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'hemani2183@gmail.com').toLowerCase();
const GCS_BUCKET_NAME = (process.env.GCS_BUCKET_NAME || '').trim();

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const INDEX_PATH = path.join(UPLOADS_DIR, 'files-index.json');
const COVERS_DIR = path.resolve(UPLOADS_DIR, 'covers');
const COVERS_INDEX_PATH = path.join(COVERS_DIR, 'covers-index.json');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(COVERS_DIR, { recursive: true });

// Load Firebase projectId cleanly for verifyIdToken (requires no IAM role)
const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseProjectId = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const raw = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as { projectId?: string };
    if (raw.projectId && raw.projectId !== 'remixed-project-id') {
      firebaseProjectId = raw.projectId;
    }
  } catch (err) {
    console.error('Failed to read firebase-applet-config.json:', err);
  }
}

if (firebaseProjectId) {
  if (!getApps().length) {
    initializeApp({ projectId: firebaseProjectId });
  } else {
    getApp();
  }
}

const gcsClient = GCS_BUCKET_NAME ? new Storage() : null;

function readIndex(): Record<string, StoredFileMeta> {
  if (!fs.existsSync(INDEX_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(INDEX_PATH, 'utf-8')) as Record<string, StoredFileMeta>;
  } catch {
    return {};
  }
}

function writeIndex(index: Record<string, StoredFileMeta>): void {
  const tmpPath = `${INDEX_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(index, null, 2), 'utf-8');
  fs.renameSync(tmpPath, INDEX_PATH);
}

function readCoversIndex(): Record<string, StoredCoverMeta> {
  if (!fs.existsSync(COVERS_INDEX_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(COVERS_INDEX_PATH, 'utf-8')) as Record<string, StoredCoverMeta>;
  } catch {
    return {};
  }
}

function writeCoversIndex(index: Record<string, StoredCoverMeta>): void {
  const tmpPath = `${COVERS_INDEX_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(index, null, 2), 'utf-8');
  fs.renameSync(tmpPath, COVERS_INDEX_PATH);
}

function detectRasterImage(
  buf: Buffer
): { mimeType: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif'; ext: string } | null {
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: '.png' };
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: '.jpg' };
  }
  if (buf.length >= 6 && buf.subarray(0, 4).toString('ascii') === 'GIF8') {
    return { mimeType: 'image/gif', ext: '.gif' };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', ext: '.webp' };
  }
  return null;
}

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'release-package.bin');
  const cleaned = base.replace(/[^a-zA-Z0-9._\-() ]/g, '_').trim();
  return (cleaned || 'release-package.bin').slice(0, 140);
}

function isValidFileId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{6,64}$/.test(id);
}

async function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

async function requireOwnerAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!firebaseProjectId) {
    res.status(503).json({ error: 'Authentication service is not configured.' });
    return;
  }

  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }

  try {
    const decoded = await getAuth().verifyIdToken(match[1]);
    const email = (decoded.email || '').toLowerCase();
    if (!decoded.email_verified || email !== OWNER_EMAIL) {
      res.status(403).json({ error: 'Only the verified hub owner can upload or remove files.' });
      return;
    }
    res.locals.ownerEmail = email;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

const MAX_UPLOAD_BYTES = 512 * 1024 * 1024; // 512 MB
const CHUNK_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB per HTTP chunk (under Cloud Run 32 MB ceiling)
const STAGING_DIR = path.resolve(UPLOADS_DIR, '.staging');
fs.mkdirSync(STAGING_DIR, { recursive: true });

interface ChunkUploadMeta {
  uploadId: string;
  originalName: string;
  mimeType: string;
  declaredSizeBytes: number;
  totalChunks: number;
  receivedChunks: number;
  receivedBytes: number;
  ownerEmail: string;
  createdAt: number;
}

function isValidHexUploadId(id: string): boolean {
  return /^[a-f0-9]{24}$/.test(id);
}

function cleanupStaleStagingFiles(): void {
  try {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const entry of fs.readdirSync(STAGING_DIR)) {
      const full = path.resolve(STAGING_DIR, entry);
      if (!full.startsWith(STAGING_DIR + path.sep)) continue;
      const stat = fs.statSync(full);
      if (stat.mtimeMs < cutoff) {
        fs.unlinkSync(full);
      }
    }
  } catch {
    // Best-effort cleanup
  }
}

cleanupStaleStagingFiles();

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const fileId = crypto.randomBytes(12).toString('hex');
    const ext = path.extname(sanitizeFileName(file.originalname)).slice(0, 16);
    cb(null, `${fileId}${ext}`);
  },
});

const upload = multer({
  storage: uploadStorage,
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
});

const MAX_COVER_BYTES = 5 * 1024 * 1024; // 5 MB
const coverUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_COVER_BYTES,
    files: 1,
  },
});

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Scoped rate limiter reserved strictly for write/mutation/sensitive endpoints.
  // Never applied to static assets, /api/app-version, or cached /api/thumb images.
  function createWriteRateLimiter(opts: { windowMs: number; max: number; message: string }) {
    const hits = new Map<string, { count: number; resetAt: number }>();
    return (req: Request, res: Response, next: NextFunction): void => {
      const now = Date.now();
      if (hits.size > 500) {
        for (const [k, v] of hits) {
          if (v.resetAt <= now) hits.delete(k);
        }
      }
      const key = String(req.ip || 'unknown');
      const existing = hits.get(key);
      if (existing && existing.resetAt > now) {
        if (existing.count >= opts.max) {
          res.status(429).json({ error: opts.message });
          return;
        }
        existing.count += 1;
      } else {
        hits.set(key, { count: 1, resetAt: now + opts.windowMs });
      }
      next();
    };
  }

  const uploadRateLimit = createWriteRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 60,
    message: 'Too many upload requests. Please wait a few minutes and try again.',
  });
  const mutationRateLimit = createWriteRateLimiter({
    windowMs: 5 * 60 * 1000,
    max: 30,
    message: 'Too many requests. Please wait a moment and try again.',
  });

  const SERVER_BUILD_ID = (() => {
    try {
      const distIndex = path.resolve(process.cwd(), 'dist', 'index.html');
      if (fs.existsSync(distIndex)) {
        const html = fs.readFileSync(distIndex, 'utf-8');
        return crypto.createHash('sha1').update(html).digest('hex').slice(0, 12);
      }
    } catch {
      // Fallback to boot timestamp
    }
    return `dev-${Date.now().toString(36)}`;
  })();

  // Public non-sensitive app build version for web/PWA auto-update checks
  app.get('/api/app-version', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({
      buildId: SERVER_BUILD_ID,
      serverTime: new Date().toISOString(),
    });
  });

  // Public non-sensitive storage capability status
  app.get('/api/storage-status', (_req, res) => {
    res.json({
      gcsConfigured: Boolean(GCS_BUCKET_NAME),
      maxUploadBytes: MAX_UPLOAD_BYTES,
      chunkSizeBytes: CHUNK_SIZE_BYTES,
    });
  });

  async function finalizeUploadedFile(params: {
    fileId: string;
    storedFileName: string;
    resolvedFilePath: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    ownerEmail: string;
  }) {
    const { fileId, storedFileName, resolvedFilePath, originalName, mimeType, sizeBytes, ownerEmail } = params;
    const sha256 = await computeFileSha256(resolvedFilePath);

    let storageBackend: 'local' | 'gcs' = 'local';
    let gcsObjectName: string | undefined;

    if (gcsClient && GCS_BUCKET_NAME) {
      const objectName = `win64-vault/${fileId}-${originalName}`;
      await gcsClient.bucket(GCS_BUCKET_NAME).upload(resolvedFilePath, {
        destination: objectName,
        metadata: {
          contentType: mimeType,
          contentDisposition: `attachment; filename="${originalName}"`,
        },
      });
      storageBackend = 'gcs';
      gcsObjectName = objectName;
      fs.unlink(resolvedFilePath, () => undefined);
    }

    const index = readIndex();
    index[fileId] = {
      fileId,
      originalName,
      storedFileName,
      mimeType,
      sizeBytes,
      sha256,
      storageBackend,
      gcsObjectName,
      uploadedByEmail: ownerEmail,
      uploadedAt: new Date().toISOString(),
      downloads: 0,
    };
    writeIndex(index);

    return {
      fileId,
      fileName: originalName,
      fileSizeBytes: sizeBytes,
      sha256,
      storageBackend,
      downloadUrl: `/api/files/${fileId}`,
    };
  }

  // Owner-only chunked upload init (bypasses Cloud Run 32 MB single-request body limit)
  app.post('/api/upload/init', uploadRateLimit, requireOwnerAuth, (req: Request, res: Response) => {
    cleanupStaleStagingFiles();

    const body = (req.body || {}) as {
      fileName?: unknown;
      fileSizeBytes?: unknown;
      mimeType?: unknown;
      totalChunks?: unknown;
    };

    const rawFileName = typeof body.fileName === 'string' ? body.fileName : '';
    const fileSizeBytes = Number(body.fileSizeBytes);
    const totalChunks = Number(body.totalChunks);
    const mimeType =
      typeof body.mimeType === 'string' && body.mimeType.trim()
        ? body.mimeType.trim().slice(0, 120)
        : 'application/octet-stream';

    if (!rawFileName.trim()) {
      res.status(400).json({ error: 'Missing file name.' });
      return;
    }
    if (!Number.isInteger(fileSizeBytes) || fileSizeBytes <= 0) {
      res.status(400).json({ error: 'Invalid file size.' });
      return;
    }
    if (fileSizeBytes > MAX_UPLOAD_BYTES) {
      res.status(400).json({
        error: 'File exceeds the 512 MB direct upload limit. Use External / GCS Link for larger files.',
      });
      return;
    }
    const expectedChunks = Math.ceil(fileSizeBytes / CHUNK_SIZE_BYTES);
    if (!Number.isInteger(totalChunks) || totalChunks !== expectedChunks || totalChunks > 256) {
      res.status(400).json({ error: 'Invalid chunk count.' });
      return;
    }

    const uploadId = crypto.randomBytes(12).toString('hex');
    const partPath = path.resolve(STAGING_DIR, `${uploadId}.part`);
    const metaPath = path.resolve(STAGING_DIR, `${uploadId}.meta.json`);
    if (!partPath.startsWith(STAGING_DIR + path.sep) || !metaPath.startsWith(STAGING_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid staging path.' });
      return;
    }

    const meta: ChunkUploadMeta = {
      uploadId,
      originalName: sanitizeFileName(rawFileName),
      mimeType,
      declaredSizeBytes: fileSizeBytes,
      totalChunks,
      receivedChunks: 0,
      receivedBytes: 0,
      ownerEmail: String(res.locals.ownerEmail || OWNER_EMAIL).toLowerCase(),
      createdAt: Date.now(),
    };

    fs.writeFileSync(partPath, Buffer.alloc(0));
    fs.writeFileSync(metaPath, JSON.stringify(meta), 'utf-8');

    res.status(201).json({
      uploadId,
      chunkSizeBytes: CHUNK_SIZE_BYTES,
      totalChunks,
    });
  });

  // Owner-only chunk append endpoint (8 MB binary slices)
  app.post(
    '/api/upload/chunk/:uploadId/:chunkIndex',
    requireOwnerAuth,
    express.raw({ type: 'application/octet-stream', limit: '12mb' }),
    async (req: Request, res: Response) => {
      const uploadId = String(req.params.uploadId || '');
      const chunkIndexRaw = String(req.params.chunkIndex || '');
      if (!isValidHexUploadId(uploadId) || !/^[0-9]{1,4}$/.test(chunkIndexRaw)) {
        res.status(400).json({ error: 'Invalid chunk parameters.' });
        return;
      }
      const chunkIndex = Number(chunkIndexRaw);

      const partPath = path.resolve(STAGING_DIR, `${uploadId}.part`);
      const metaPath = path.resolve(STAGING_DIR, `${uploadId}.meta.json`);
      if (
        !partPath.startsWith(STAGING_DIR + path.sep) ||
        !metaPath.startsWith(STAGING_DIR + path.sep) ||
        !fs.existsSync(metaPath) ||
        !fs.existsSync(partPath)
      ) {
        res.status(404).json({ error: 'Upload session not found or expired. Please try again.' });
        return;
      }

      let meta: ChunkUploadMeta;
      try {
        meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as ChunkUploadMeta;
      } catch {
        res.status(500).json({ error: 'Corrupt upload session metadata.' });
        return;
      }

      const callerEmail = String(res.locals.ownerEmail || '').toLowerCase();
      if (meta.ownerEmail !== callerEmail) {
        res.status(403).json({ error: 'Upload session owner mismatch.' });
        return;
      }

      if (chunkIndex < 0 || chunkIndex >= meta.totalChunks) {
        res.status(400).json({ error: 'Chunk index out of bounds.' });
        return;
      }

      // Idempotent guard if the previous chunk succeeded on disk and client retried it
      if (chunkIndex === meta.receivedChunks - 1) {
        res.json({
          ok: true,
          receivedChunks: meta.receivedChunks,
          receivedBytes: meta.receivedBytes,
          duplicate: true,
        });
        return;
      }

      if (chunkIndex !== meta.receivedChunks) {
        res.status(409).json({
          error: `Out-of-order chunk (${chunkIndex}); expected ${meta.receivedChunks}.`,
        });
        return;
      }

      const chunkBuf = req.body;
      if (!Buffer.isBuffer(chunkBuf) || chunkBuf.length === 0 || chunkBuf.length > CHUNK_SIZE_BYTES + 1024) {
        res.status(400).json({ error: 'Invalid or empty file chunk.' });
        return;
      }

      if (meta.receivedBytes + chunkBuf.length > meta.declaredSizeBytes || meta.receivedBytes + chunkBuf.length > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: 'Uploaded data exceeds declared file size.' });
        return;
      }

      await fs.promises.appendFile(partPath, chunkBuf);
      meta.receivedChunks += 1;
      meta.receivedBytes += chunkBuf.length;
      fs.writeFileSync(metaPath, JSON.stringify(meta), 'utf-8');

      res.json({
        ok: true,
        receivedChunks: meta.receivedChunks,
        receivedBytes: meta.receivedBytes,
      });
    }
  );

  // Owner-only chunked upload finalize endpoint
  app.post('/api/upload/complete/:uploadId', requireOwnerAuth, async (req: Request, res: Response) => {
    const uploadId = String(req.params.uploadId || '');
    if (!isValidHexUploadId(uploadId)) {
      res.status(400).json({ error: 'Invalid upload identifier.' });
      return;
    }

    const partPath = path.resolve(STAGING_DIR, `${uploadId}.part`);
    const metaPath = path.resolve(STAGING_DIR, `${uploadId}.meta.json`);
    if (
      !partPath.startsWith(STAGING_DIR + path.sep) ||
      !metaPath.startsWith(STAGING_DIR + path.sep) ||
      !fs.existsSync(metaPath) ||
      !fs.existsSync(partPath)
    ) {
      res.status(404).json({ error: 'Upload session not found.' });
      return;
    }

    let meta: ChunkUploadMeta;
    try {
      meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as ChunkUploadMeta;
    } catch {
      res.status(500).json({ error: 'Corrupt upload session metadata.' });
      return;
    }

    const callerEmail = String(res.locals.ownerEmail || '').toLowerCase();
    if (meta.ownerEmail !== callerEmail) {
      res.status(403).json({ error: 'Upload session owner mismatch.' });
      return;
    }

    if (meta.receivedChunks !== meta.totalChunks || meta.receivedBytes !== meta.declaredSizeBytes) {
      res.status(400).json({
        error: `Upload incomplete (${meta.receivedChunks}/${meta.totalChunks} chunks received).`,
      });
      return;
    }

    const fileId = crypto.randomBytes(12).toString('hex');
    const ext = path.extname(meta.originalName).slice(0, 16);
    const storedFileName = `${fileId}${ext}`;
    const finalPath = path.resolve(UPLOADS_DIR, storedFileName);
    if (!finalPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid destination path.' });
      return;
    }

    try {
      await fs.promises.rename(partPath, finalPath);
      fs.unlink(metaPath, () => undefined);

      const result = await finalizeUploadedFile({
        fileId,
        storedFileName,
        resolvedFilePath: finalPath,
        originalName: meta.originalName,
        mimeType: meta.mimeType,
        sizeBytes: meta.receivedBytes,
        ownerEmail: callerEmail,
      });

      res.status(201).json(result);
    } catch (err) {
      fs.unlink(partPath, () => undefined);
      fs.unlink(metaPath, () => undefined);
      fs.unlink(finalPath, () => undefined);
      console.error('Chunked upload completion failed:', err);
      res.status(500).json({ error: 'Failed to finalize uploaded file.' });
    }
  });

  // Owner-only chunked upload abort cleanup
  app.delete('/api/upload/abort/:uploadId', requireOwnerAuth, (req: Request, res: Response) => {
    const uploadId = String(req.params.uploadId || '');
    if (!isValidHexUploadId(uploadId)) {
      res.status(400).json({ error: 'Invalid upload identifier.' });
      return;
    }
    const partPath = path.resolve(STAGING_DIR, `${uploadId}.part`);
    const metaPath = path.resolve(STAGING_DIR, `${uploadId}.meta.json`);
    if (metaPath.startsWith(STAGING_DIR + path.sep) && fs.existsSync(metaPath)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as ChunkUploadMeta;
        if (meta.ownerEmail !== String(res.locals.ownerEmail || '').toLowerCase()) {
          res.status(403).json({ error: 'Upload session owner mismatch.' });
          return;
        }
      } catch {
        // Proceed with cleanup
      }
      fs.unlink(metaPath, () => undefined);
    }
    if (partPath.startsWith(STAGING_DIR + path.sep)) {
      fs.unlink(partPath, () => undefined);
    }
    res.json({ aborted: true });
  });

  // Owner-only single-request file upload endpoint (ideal for files <= 24 MB)
  app.post('/api/upload', uploadRateLimit, requireOwnerAuth, upload.single('file'), async (req: Request, res: Response) => {
    const uploadedFile = req.file;
    if (!uploadedFile) {
      res.status(400).json({ error: 'No file attached.' });
      return;
    }

    const resolvedUploadPath = path.resolve(uploadedFile.path);
    if (!resolvedUploadPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid file destination.' });
      return;
    }

    try {
      const result = await finalizeUploadedFile({
        fileId: path.parse(uploadedFile.filename).name,
        storedFileName: uploadedFile.filename,
        resolvedFilePath: resolvedUploadPath,
        originalName: sanitizeFileName(uploadedFile.originalname),
        mimeType: uploadedFile.mimetype || 'application/octet-stream',
        sizeBytes: uploadedFile.size,
        ownerEmail: String(res.locals.ownerEmail || OWNER_EMAIL),
      });

      res.status(201).json(result);
    } catch (err) {
      fs.unlink(resolvedUploadPath, () => undefined);
      console.error('Upload processing failed:', err);
      res.status(500).json({ error: 'Failed to process uploaded file.' });
    }
  });

  // Public attachment download endpoint
  app.get('/api/files/:fileId', async (req: Request, res: Response) => {
    const fileId = String(req.params.fileId || '');
    if (!isValidFileId(fileId)) {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }

    const index = readIndex();
    const meta = index[fileId];
    if (!meta) {
      res.status(404).json({ error: 'Requested file was not found.' });
      return;
    }

    meta.downloads = (meta.downloads || 0) + 1;
    writeIndex(index);

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${meta.originalName}"`);
    res.setHeader('Content-Type', meta.mimeType || 'application/octet-stream');

    if (meta.storageBackend === 'gcs' && meta.gcsObjectName && gcsClient && GCS_BUCKET_NAME) {
      const readStream = gcsClient.bucket(GCS_BUCKET_NAME).file(meta.gcsObjectName).createReadStream();
      readStream.on('error', (err) => {
        console.error('GCS stream error:', err);
        if (!res.headersSent) {
          res.status(502).json({ error: 'Failed to stream file from Cloud Storage.' });
        }
      });
      readStream.pipe(res);
      return;
    }

    const filePath = path.resolve(UPLOADS_DIR, meta.storedFileName);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'File binary is unavailable on server.' });
      return;
    }

    res.setHeader('Content-Length', String(meta.sizeBytes));
    fs.createReadStream(filePath).pipe(res);
  });

  // Public file stats lookup (non-sensitive download count)
  app.get('/api/files/:fileId/meta', (req: Request, res: Response) => {
    const fileId = String(req.params.fileId || '');
    if (!isValidFileId(fileId)) {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }
    const index = readIndex();
    const meta = index[fileId];
    if (!meta) {
      res.status(404).json({ error: 'File metadata not found.' });
      return;
    }
    res.json({
      fileId: meta.fileId,
      fileName: meta.originalName,
      sizeBytes: meta.sizeBytes,
      sha256: meta.sha256,
      downloads: meta.downloads || 0,
      storageBackend: meta.storageBackend,
    });
  });

  // Owner-only file deletion endpoint
  app.delete('/api/files/:fileId', mutationRateLimit, requireOwnerAuth, async (req: Request, res: Response) => {
    const fileId = String(req.params.fileId || '');
    if (!isValidFileId(fileId)) {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }

    const index = readIndex();
    const meta = index[fileId];
    if (!meta) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    if (meta.storageBackend === 'gcs' && meta.gcsObjectName && gcsClient && GCS_BUCKET_NAME) {
      await gcsClient.bucket(GCS_BUCKET_NAME).file(meta.gcsObjectName).delete({ ignoreNotFound: true });
    } else {
      const filePath = path.resolve(UPLOADS_DIR, meta.storedFileName);
      if (filePath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    delete index[fileId];
    writeIndex(index);
    res.json({ deleted: true, fileId });
  });

  // Owner-only raster cover image upload (PNG/JPEG/WebP/GIF only, magic-byte verified)
  app.post(
    '/api/upload-cover',
    uploadRateLimit,
    requireOwnerAuth,
    coverUpload.single('cover'),
    async (req: Request, res: Response) => {
      const file = req.file;
      if (!file || !file.buffer || file.buffer.length <= 0) {
        res.status(400).json({ error: 'Please select an image file to upload.' });
        return;
      }

      const detected = detectRasterImage(file.buffer);
      if (!detected) {
        res.status(400).json({
          error: 'Only PNG, JPEG, WebP, or GIF image files are supported (max 5 MB).',
        });
        return;
      }

      const coverId = crypto.randomBytes(12).toString('hex');
      const storedFileName = `${coverId}${detected.ext}`;
      const ownerEmail = String(res.locals.ownerEmail || OWNER_EMAIL).toLowerCase();

      try {
        let storageBackend: 'local' | 'gcs' = 'local';
        let gcsObjectName: string | undefined;

        if (gcsClient && GCS_BUCKET_NAME) {
          const objectName = `win64-vault/covers/${storedFileName}`;
          await gcsClient.bucket(GCS_BUCKET_NAME).file(objectName).save(file.buffer, {
            contentType: detected.mimeType,
            metadata: {
              cacheControl: 'public, max-age=31536000, immutable',
            },
          });
          storageBackend = 'gcs';
          gcsObjectName = objectName;
        } else {
          const resolvedCoverPath = path.resolve(COVERS_DIR, storedFileName);
          if (!resolvedCoverPath.startsWith(COVERS_DIR + path.sep)) {
            res.status(400).json({ error: 'Invalid cover storage path.' });
            return;
          }
          fs.writeFileSync(resolvedCoverPath, file.buffer);
        }

        const coversIndex = readCoversIndex();
        coversIndex[coverId] = {
          coverId,
          storedFileName,
          mimeType: detected.mimeType,
          sizeBytes: file.buffer.length,
          storageBackend,
          gcsObjectName,
          uploadedByEmail: ownerEmail,
          uploadedAt: new Date().toISOString(),
        };
        writeCoversIndex(coversIndex);

        res.status(201).json({
          coverId,
          coverImageUrl: `/api/media/${coverId}`,
          mimeType: detected.mimeType,
          sizeBytes: file.buffer.length,
        });
      } catch (err) {
        console.error('Cover upload failed:', err);
        res.status(500).json({ error: 'Failed to store uploaded cover image.' });
      }
    }
  );

  // Public inline serving for verified vault cover artwork
  app.get('/api/media/:coverId', (req: Request, res: Response) => {
    const coverId = String(req.params.coverId || '');
    if (!isValidFileId(coverId)) {
      res.status(400).json({ error: 'Invalid media identifier.' });
      return;
    }

    const coversIndex = readCoversIndex();
    const meta = coversIndex[coverId];
    if (!meta) {
      res.status(404).json({ error: 'Cover artwork not found.' });
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    if (meta.storageBackend === 'gcs' && meta.gcsObjectName && gcsClient && GCS_BUCKET_NAME) {
      const readStream = gcsClient.bucket(GCS_BUCKET_NAME).file(meta.gcsObjectName).createReadStream();
      readStream.on('error', (err) => {
        console.error('GCS cover stream error:', err);
        if (!res.headersSent) {
          res.status(502).json({ error: 'Failed to stream cover image.' });
        }
      });
      readStream.pipe(res);
      return;
    }

    const coverPath = path.resolve(COVERS_DIR, meta.storedFileName);
    if (!coverPath.startsWith(COVERS_DIR + path.sep) || !fs.existsSync(coverPath)) {
      res.status(404).json({ error: 'Cover artwork binary unavailable.' });
      return;
    }

    res.setHeader('Content-Length', String(meta.sizeBytes));
    fs.createReadStream(coverPath).pipe(res);
  });

  interface DealItem {
    id: string;
    title: string;
    store: string;
    steamAppId?: string | null;
    salePrice: string;
    normalPrice: string;
    salePriceUsd?: number | null;
    normalPriceUsd?: number | null;
    cheapestPriceUsd?: number | null;
    cheapestDate?: string | null;
    isHistoricalLow?: boolean;
    savingsPercent: number;
    url: string;
    imageUrl: string | null;
  }

  interface FreeStoreItem {
    id: string;
    title: string;
    store: string;
    status: 'Free Now' | 'Upcoming Free';
    originalPrice: string;
    endDate: string;
    url: string;
    imageUrl: string | null;
  }

  interface GiveawayItem {
    id: string;
    title: string;
    platform: string;
    worth: string;
    url: string;
    endDate: string;
    imageUrl: string | null;
  }

  interface NewsItem {
    id: string;
    title: string;
    source: string;
    publishedAt: string;
    url: string;
    imageUrl: string | null;
  }

  interface SyncMeta {
    lastUpdatedAt: string;
    nextScheduledAt: string;
    syncDateKey: string;
    autoDailyEnabled: boolean;
  }

  interface GamingFeedPayload {
    deals: DealItem[];
    freeItems: FreeStoreItem[];
    giveaways: GiveawayItem[];
    news: NewsItem[];
    fetchedAt: string;
    syncMeta: SyncMeta;
  }

  const ALLOWED_IMAGE_HOSTS = new Set([
    'shared.fastly.steamstatic.com',
    'shared.akamai.steamstatic.com',
    'shared.cloudflare.steamstatic.com',
    'cdn.akamai.steamstatic.com',
    'cdn.cloudflare.steamstatic.com',
    'steamcdn-a.akamaihd.net',
    'gmedia.playstation.com',
    'www.gamerpower.com',
    'cdn1.epicgames.com',
    'cdn2.unrealengine.com',
    'images.gog-statics.com',
    'images.cheapshark.com',
    'www.cheapshark.com',
    'upload.wikimedia.org',
    'raw.githubusercontent.com',
    'avatars.githubusercontent.com',
    'opengraph.githubassets.com',
    'user-images.githubusercontent.com',
    'objects.githubusercontent.com',
  ]);

  interface SteamPriceInfo {
    price: string;
    initialPrice: string;
    discountPercent: number;
  }

  interface SteamTrailerInfo {
    id: string;
    name: string;
    thumbnail: string | null;
    hlsUrl: string | null;
    mp4Url: string | null;
    webmUrl: string | null;
  }

  interface PcSpecRow {
    label: string;
    value: string;
  }

  type CurrencyCode = 'INR' | 'USD' | 'EUR';

  function parseCurrencyParam(rawCurrency: unknown, rawCc?: unknown): { currency: CurrencyCode; cc: 'in' | 'us' | 'de' } {
    const cur = String(rawCurrency || '').trim().toUpperCase();
    const ccRaw = String(rawCc || '').trim().toLowerCase();
    if (cur === 'USD' || ccRaw === 'us') return { currency: 'USD', cc: 'us' };
    if (cur === 'EUR' || ccRaw === 'de' || ccRaw === 'eu') return { currency: 'EUR', cc: 'de' };
    return { currency: 'INR', cc: 'in' };
  }

  interface HistoricalLowInfo {
    steamAppId: string;
    currentBestUsd: number | null;
    cheapestPriceEverUsd: number | null;
    cheapestDate: string | null;
    isHistoricalLow: boolean;
    nearHistoricalLow: boolean;
    dealUrl: string | null;
  }

  interface SteamGamePreview {
    appId: string;
    releaseDate: string;
    shortDescription: string;
    fullDescription: string;
    developers: string[];
    publishers: string[];
    genres: string[];
    categories: string[];
    screenshots: string[];
    trailers: SteamTrailerInfo[];
    reviewDesc: string;
    totalReviews: number;
    totalPositive: number;
    positivePercent: number | null;
    metacriticScore: number | null;
    metacriticUrl: string | null;
    minimumSpecs: PcSpecRow[];
    recommendedSpecs: PcSpecRow[];
    priceInfo: SteamPriceInfo | null;
    historicalLow?: HistoricalLowInfo | null;
  }

  const ALLOWED_VIDEO_HOSTS = new Set([
    'video.akamai.steamstatic.com',
    'video.fastly.steamstatic.com',
    'video.cloudflare.steamstatic.com',
    'cdn.akamai.steamstatic.com',
    'cdn.cloudflare.steamstatic.com',
    'steamcdn-a.akamaihd.net',
  ]);

  function safeAllowlistedVideoUrl(raw: unknown): string | null {
    const valid = safeHttpsUrl(raw);
    if (!valid) return null;
    try {
      const parsed = new URL(valid);
      if (parsed.port !== '' || !ALLOWED_VIDEO_HOSTS.has(parsed.hostname.toLowerCase())) {
        return null;
      }
      return parsed.toString();
    } catch {
      return null;
    }
  }

  function decodeHtmlEntities(input: string): string {
    return input
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&reg;/gi, '®')
      .replace(/&trade;/gi, '™')
      .replace(/&copy;/gi, '©')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>');
  }

  function parseSteamPcRequirementsHtml(rawHtml?: string): PcSpecRow[] {
    if (!rawHtml || typeof rawHtml !== 'string') return [];
    const prepared = rawHtml
      .replace(/<\/li>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, '');
    const lines = decodeHtmlEntities(prepared)
      .split('\n')
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    const rows: PcSpecRow[] = [];
    for (const line of lines) {
      if (/^(minimum|recommended):?$/i.test(line)) continue;
      const colonIdx = line.indexOf(':');
      if (colonIdx > 1 && colonIdx < 28) {
        const label = line.slice(0, colonIdx).trim();
        const value = line.slice(colonIdx + 1).trim();
        if (label && value) {
          rows.push({ label: label.slice(0, 40), value: value.slice(0, 220) });
        }
      } else if (line.length >= 4) {
        rows.push({ label: 'Requirement', value: line.slice(0, 220) });
      }
      if (rows.length >= 12) break;
    }
    return rows;
  }

  const steamGameCache = new Map<string, { expiresAt: number; data: SteamGamePreview }>();
  const steamPriceCache = new Map<string, { expiresAt: number; data: SteamPriceInfo | null }>();
  const historicalLowCache = new Map<string, { expiresAt: number; data: HistoricalLowInfo | null }>();
  const steamProfileCache = new Map<
    string,
    {
      expiresAt: number;
      data: {
        synced: boolean;
        isPrivate?: boolean;
        steamId64?: string;
        personaName?: string;
        avatarUrl?: string;
        ownedGames: Array<{ appId: string; name: string; hoursPlayed: number }>;
        wishlistAppIds: string[];
        message?: string;
      };
    }
  >();

  const DAILY_SYNC_APP_IDS = [
    '3240220', '1174180', '2668510', '110800', '12200', '204100',
    '1774580', '1172380', '1846380', '1426210', '1328670', '1237970', '1172470', '1517290',
    '3159330', '3035570', '2208920', '447040', '2369390', '359550',
    '1091500', '2138330', '292030', '20920',
    '730', '220', '620', '550', '570',
    '2322010', '2215430', '1817070', '1888930', '2420110',
    '782330', '489830', '377160', '1716740', '2677660',
    '2246340', '2050650', '1196590', '1364780', '2054970', '601150', '582010', '1446780',
    '976730', '1551360', '1240440', '1097840', '1172620', '1938090', '2483190',
    '2909400', '1462040', '2515020', '524220', '1088850', '750920', '4080220',
    '1030840', '397540', '1295660', '8870', '268500', '2878980',
    '1245620', '814380', '1778820', '2622380', '1888160', '1790600',
  ];

  const CACHE_DIR = path.resolve(process.cwd(), '.cache');
  const DAILY_CACHE_PATH = path.join(CACHE_DIR, 'daily-sync.json');
  fs.mkdirSync(CACHE_DIR, { recursive: true });

  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  let cachedFeed: { expiresAt: number; data: GamingFeedPayload } | null = null;
  let syncInFlight: Promise<GamingFeedPayload> | null = null;
  let lastManualSyncMs = 0;

  function getTodayKey(): string {
    return new Date().toISOString().slice(0, 10);
  }

  function loadPersistedDailyCache(): { expiresAt: number; data: GamingFeedPayload } | null {
    if (!fs.existsSync(DAILY_CACHE_PATH)) return null;
    try {
      const parsed = JSON.parse(fs.readFileSync(DAILY_CACHE_PATH, 'utf-8')) as {
        feed?: GamingFeedPayload;
        prices?: Record<string, SteamPriceInfo | null>;
        expiresAt?: number;
      };
      const now = Date.now();
      if (parsed.prices && parsed.expiresAt && parsed.expiresAt > now) {
        for (const [id, info] of Object.entries(parsed.prices)) {
          steamPriceCache.set(`in:${id}`, { expiresAt: parsed.expiresAt, data: info });
        }
      }
      if (parsed.feed && parsed.expiresAt && parsed.expiresAt > now) {
        const hasMissingNewsArt = Array.isArray(parsed.feed.news) && parsed.feed.news.some((n) => !n?.imageUrl);
        if (!hasMissingNewsArt) {
          return { expiresAt: parsed.expiresAt, data: parsed.feed };
        }
      }
    } catch {
      // Ignore corrupt cache file and regenerate cleanly
    }
    return null;
  }

  function savePersistedDailyCache(
    feed: GamingFeedPayload,
    prices: Record<string, SteamPriceInfo | null>,
    expiresAt: number
  ): void {
    try {
      const tmp = `${DAILY_CACHE_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ feed, prices, expiresAt }), 'utf-8');
      fs.renameSync(tmp, DAILY_CACHE_PATH);
    } catch {
      // Ignore disk cache write errors
    }
  }

  async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'GamersParadise-Win64/1.0' },
      });
      if (!response.ok) return null;
      return (await response.json()) as T;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchTextWithTimeout(url: string, timeoutMs = 5500): Promise<string | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'GamersParadise-Win64/1.0' },
      });
      if (!response.ok) return null;
      return await response.text();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function lookupHistoricalLowForApp(appId: string, prefetchedGameId?: string | null): Promise<HistoricalLowInfo | null> {
    const now = Date.now();
    const cached = historicalLowCache.get(appId);
    if (cached && cached.expiresAt > now) {
      return cached.data;
    }

    let gameId = prefetchedGameId || null;
    let currentBestUsd: number | null = null;
    let dealUrl: string | null = null;

    if (!gameId) {
      const dealsRaw = await fetchJsonWithTimeout<
        Array<{ gameID?: string; dealID?: string; salePrice?: string }>
      >(`https://www.cheapshark.com/api/1.0/deals?steamAppID=${encodeURIComponent(appId)}&pageSize=1`);
      const first = Array.isArray(dealsRaw) ? dealsRaw[0] : undefined;
      if (first?.gameID) {
        gameId = String(first.gameID);
      }
      if (first?.salePrice) {
        const parsed = Number(first.salePrice);
        if (Number.isFinite(parsed)) currentBestUsd = parsed;
      }
      if (first?.dealID) {
        dealUrl = `https://www.cheapshark.com/redirect?dealID=${encodeURIComponent(String(first.dealID))}`;
      }
    }

    if (!gameId) {
      historicalLowCache.set(appId, { expiresAt: now + 6 * 60 * 60 * 1000, data: null });
      return null;
    }

    const gameRaw = await fetchJsonWithTimeout<{
      cheapestPriceEver?: { price?: string; date?: number };
      deals?: Array<{ price?: string; dealID?: string; storeID?: string }>;
    }>(`https://www.cheapshark.com/api/1.0/games?id=${encodeURIComponent(gameId)}`);

    const cheapestUsdRaw = Number(gameRaw?.cheapestPriceEver?.price);
    const cheapestPriceEverUsd = Number.isFinite(cheapestUsdRaw) ? cheapestUsdRaw : null;
    const cheapestTs = Number(gameRaw?.cheapestPriceEver?.date || 0);
    const cheapestDate =
      cheapestTs > 0
        ? new Date(cheapestTs * 1000).toLocaleDateString('en-US', {
            month: 'short',
            year: 'numeric',
          })
        : null;

    const topDeal = gameRaw?.deals?.[0];
    if (currentBestUsd === null && topDeal?.price) {
      const parsed = Number(topDeal.price);
      if (Number.isFinite(parsed)) currentBestUsd = parsed;
    }
    if (!dealUrl && topDeal?.dealID) {
      dealUrl = `https://www.cheapshark.com/redirect?dealID=${encodeURIComponent(String(topDeal.dealID))}`;
    }

    const isHistoricalLow =
      cheapestPriceEverUsd !== null &&
      currentBestUsd !== null &&
      currentBestUsd <= cheapestPriceEverUsd + 0.25;
    const nearHistoricalLow =
      !isHistoricalLow &&
      cheapestPriceEverUsd !== null &&
      currentBestUsd !== null &&
      cheapestPriceEverUsd > 0 &&
      currentBestUsd <= cheapestPriceEverUsd * 1.15;

    const result: HistoricalLowInfo = {
      steamAppId: appId,
      currentBestUsd,
      cheapestPriceEverUsd,
      cheapestDate,
      isHistoricalLow,
      nearHistoricalLow,
      dealUrl,
    };

    historicalLowCache.set(appId, { expiresAt: now + 6 * 60 * 60 * 1000, data: result });
    return result;
  }

  function safeHttpsUrl(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    try {
      const parsed = new URL(raw);
      return parsed.protocol === 'https:' ? parsed.toString() : null;
    } catch {
      return null;
    }
  }

  function safeAllowlistedThumbUrl(raw: unknown): string | null {
    const valid = safeHttpsUrl(raw);
    if (!valid) return null;
    try {
      const parsed = new URL(valid);
      if (parsed.port !== '' || !ALLOWED_IMAGE_HOSTS.has(parsed.hostname.toLowerCase())) {
        return null;
      }
      return `/api/thumb?url=${encodeURIComponent(parsed.toString())}`;
    } catch {
      return null;
    }
  }

  app.get('/api/steam-prices', async (req: Request, res: Response) => {
    const rawIds = typeof req.query.appIds === 'string' ? req.query.appIds.trim() : '';
    if (!/^[0-9]{1,10}(,[0-9]{1,10}){0,39}$/.test(rawIds)) {
      res.status(400).json({ error: 'Invalid Steam App IDs.' });
      return;
    }

    const { currency, cc } = parseCurrencyParam(req.query.currency, req.query.cc);
    const ids = Array.from(new Set(rawIds.split(',')));
    const now = Date.now();
    const result: Record<string, SteamPriceInfo | null> = {};
    const missing: string[] = [];

    for (const id of ids) {
      const cached = steamPriceCache.get(`${cc}:${id}`);
      if (cached && cached.expiresAt > now) {
        result[id] = cached.data;
      } else {
        missing.push(id);
      }
    }

    if (missing.length > 0) {
      const rawPrices = await fetchJsonWithTimeout<
        Record<
          string,
          {
            success?: boolean;
            data?:
              | {
                  price_overview?: {
                    final_formatted?: string;
                    initial_formatted?: string;
                    discount_percent?: number;
                  };
                }
              | unknown[];
          }
        >
      >(
        `https://store.steampowered.com/api/appdetails?appids=${missing.join(',')}&cc=${cc}&filters=price_overview`
      );

      for (const id of missing) {
        const entry = rawPrices?.[id];
        const dataObj =
          entry?.success && entry.data && !Array.isArray(entry.data)
            ? entry.data.price_overview
            : undefined;
        const info: SteamPriceInfo | null = dataObj?.final_formatted
          ? {
              price: String(dataObj.final_formatted).replace(/\s+/g, ''),
              initialPrice: String(dataObj.initial_formatted || '').replace(/\s+/g, ''),
              discountPercent: Number(dataObj.discount_percent || 0),
            }
          : null;

        result[id] = info;
        steamPriceCache.set(`${cc}:${id}`, {
          expiresAt: now + 15 * 60 * 1000,
          data: info,
        });
      }
    }

    res.json({ currency, prices: result });
  });

  app.get('/api/historical-lows', async (req: Request, res: Response) => {
    const rawIds = typeof req.query.appIds === 'string' ? req.query.appIds.trim() : '';
    if (!/^[0-9]{1,10}(,[0-9]{1,10}){0,11}$/.test(rawIds)) {
      res.status(400).json({ error: 'Invalid Steam App IDs (max 12).' });
      return;
    }

    const ids = Array.from(new Set(rawIds.split(',')));
    const entries = await Promise.all(
      ids.map(async (id) => [id, await lookupHistoricalLowForApp(id)] as const)
    );
    const lows: Record<string, HistoricalLowInfo | null> = {};
    for (const [id, info] of entries) {
      lows[id] = info;
    }
    res.json({ lows });
  });

  interface ResolvedSteamProfile {
    synced: boolean;
    isPrivate?: boolean;
    steamId64?: string;
    personaName?: string;
    avatarUrl?: string;
    ownedGames: Array<{ appId: string; name: string; hoursPlayed: number }>;
    wishlistAppIds: string[];
    message?: string;
    errorStatus?: number;
    error?: string;
  }

  async function resolveSteamProfile(rawProfile: string): Promise<ResolvedSteamProfile> {
    const trimmed = rawProfile.trim();
    if (!trimmed || trimmed.length > 160) {
      return {
        synced: false,
        ownedGames: [],
        wishlistAppIds: [],
        errorStatus: 400,
        error: 'Enter a valid Steam profile URL or Steam ID.',
      };
    }

    let profileType: 'id' | 'profiles' | null = null;
    let identifier = '';

    const steam64Match = trimmed.match(/^(?:https?:\/\/steamcommunity\.com\/profiles\/)?(7656119[0-9]{10})\/?(?:\?.*)?$/i);
    const vanityMatch = trimmed.match(/^(?:https?:\/\/steamcommunity\.com\/id\/)?([a-zA-Z0-9_-]{2,64})\/?(?:\?.*)?$/i);

    if (steam64Match) {
      profileType = 'profiles';
      identifier = steam64Match[1];
    } else if (vanityMatch && !trimmed.includes('://')) {
      profileType = 'id';
      identifier = vanityMatch[1];
    } else {
      const fullVanity = trimmed.match(/^https?:\/\/steamcommunity\.com\/id\/([a-zA-Z0-9_-]{2,64})\/?(?:\?.*)?$/i);
      if (fullVanity) {
        profileType = 'id';
        identifier = fullVanity[1];
      }
    }

    if (!profileType || !identifier) {
      return {
        synced: false,
        ownedGames: [],
        wishlistAppIds: [],
        errorStatus: 400,
        error: 'Use a public Steam profile link (steamcommunity.com/id/... or /profiles/...), Steam64 ID, or vanity name.',
      };
    }

    const cacheKey = `${profileType}:${identifier.toLowerCase()}`;
    const now = Date.now();
    const cached = steamProfileCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.data;
    }

    const profileXml = await fetchTextWithTimeout(
      `https://steamcommunity.com/${profileType}/${encodeURIComponent(identifier)}/?xml=1`
    );

    if (!profileXml) {
      return {
        synced: false,
        ownedGames: [],
        wishlistAppIds: [],
        errorStatus: 502,
        error: 'Could not reach Steam Community right now. Please try again.',
      };
    }

    const extractXmlTag = (xml: string, tag: string): string => {
      const cdataMatch = xml.match(new RegExp(`<${tag}><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`, 'i'));
      if (cdataMatch) return cdataMatch[1].trim();
      const plainMatch = xml.match(new RegExp(`<${tag}>([^<]*)<\\/${tag}>`, 'i'));
      return plainMatch ? decodeHtmlEntities(plainMatch[1].trim()) : '';
    };

    const steamId64 = extractXmlTag(profileXml, 'steamID64');
    if (!/^7656119[0-9]{10}$/.test(steamId64)) {
      return {
        synced: false,
        ownedGames: [],
        wishlistAppIds: [],
        errorStatus: 404,
        error: `Steam profile "${identifier}" not found. Double-check the URL or custom ID.`,
      };
    }

    const personaName = extractXmlTag(profileXml, 'steamID') || identifier;
    const privacyState = extractXmlTag(profileXml, 'privacyState').toLowerCase();
    const rawAvatar = extractXmlTag(profileXml, 'avatarMedium');
    const avatarUrl = safeHttpsUrl(rawAvatar) || '';

    const gamesXml = await fetchTextWithTimeout(
      `https://steamcommunity.com/profiles/${steamId64}/games/?tab=all&xml=1`
    );

    const ownedGames: Array<{ appId: string; name: string; hoursPlayed: number }> = [];
    if (gamesXml) {
      const gameBlocks = gamesXml.match(/<game>[\s\S]*?<\/game>/gi) || [];
      for (const block of gameBlocks.slice(0, 600)) {
        const appId = extractXmlTag(block, 'appID');
        const name = extractXmlTag(block, 'name');
        const hoursRaw = extractXmlTag(block, 'hoursOnRecord').replace(/,/g, '');
        const hoursPlayed = Number(hoursRaw || 0);
        if (/^[0-9]{1,10}$/.test(appId) && name) {
          ownedGames.push({
            appId,
            name: name.slice(0, 100),
            hoursPlayed: Number.isFinite(hoursPlayed) ? Math.round(hoursPlayed * 10) / 10 : 0,
          });
        }
      }
    }

    let wishlistAppIds: string[] = [];
    const wishlistV1 = await fetchJsonWithTimeout<{
      response?: { items?: Array<{ appid?: number }> };
    }>(`https://api.steampowered.com/IWishlistService/GetWishlist/v1/?steamid=${steamId64}`, 3500);
    if (Array.isArray(wishlistV1?.response?.items)) {
      wishlistAppIds = wishlistV1.response.items
        .map((item) => (item.appid ? String(item.appid) : ''))
        .filter((id) => /^[0-9]{1,10}$/.test(id))
        .slice(0, 200);
    } else {
      const wishlistLegacy = await fetchJsonWithTimeout<Record<string, unknown>>(
        `https://store.steampowered.com/wishlist/profiles/${steamId64}/wishlistdata/?p=0`,
        3500
      );
      if (wishlistLegacy && typeof wishlistLegacy === 'object' && !('success' in wishlistLegacy)) {
        wishlistAppIds = Object.keys(wishlistLegacy)
          .filter((id) => /^[0-9]{1,10}$/.test(id))
          .slice(0, 200);
      }
    }

    if (privacyState !== 'public' && ownedGames.length === 0) {
      const privatePayload = {
        synced: false,
        isPrivate: true,
        steamId64,
        personaName,
        avatarUrl,
        ownedGames: [],
        wishlistAppIds,
        message: `${personaName}'s Steam profile or Game Details are set to Private. Set "My profile" and "Game details" to Public in Steam Privacy Settings.`,
      };
      steamProfileCache.set(cacheKey, { expiresAt: now + 3 * 60 * 1000, data: privatePayload });
      return privatePayload;
    }

    if (ownedGames.length === 0) {
      const hiddenGamesPayload = {
        synced: false,
        isPrivate: true,
        steamId64,
        personaName,
        avatarUrl,
        ownedGames: [],
        wishlistAppIds,
        message: `Connected to ${personaName}, but Steam Game Details appear hidden.`,
      };
      steamProfileCache.set(cacheKey, { expiresAt: now + 3 * 60 * 1000, data: hiddenGamesPayload });
      return hiddenGamesPayload;
    }

    const payload = {
      synced: true,
      steamId64,
      personaName,
      avatarUrl,
      ownedGames,
      wishlistAppIds,
    };
    steamProfileCache.set(cacheKey, { expiresAt: now + 10 * 60 * 1000, data: payload });
    return payload;
  }

  app.get('/api/steam-profile-sync', async (req: Request, res: Response) => {
    const rawProfile = typeof req.query.profile === 'string' ? req.query.profile : '';
    const result = await resolveSteamProfile(rawProfile);
    if (result.errorStatus && result.error) {
      res.status(result.errorStatus).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.get('/api/steam-squad-sync', async (req: Request, res: Response) => {
    const rawProfiles = typeof req.query.profiles === 'string' ? req.query.profiles : '';
    const inputs = rawProfiles
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);

    if (inputs.length === 0) {
      res.status(400).json({ error: 'Provide 1 to 4 comma-separated Steam profiles.' });
      return;
    }

    const resolved = await Promise.all(inputs.map((inp) => resolveSteamProfile(inp)));
    const activeSynced = resolved.filter((r) => r.synced && r.ownedGames.length > 0);

    let sharedGames: Array<{ appId: string; name: string }> = [];
    if (activeSynced.length > 0) {
      const firstMap = new Map<string, string>();
      for (const g of activeSynced[0].ownedGames) {
        firstMap.set(g.appId, g.name);
      }
      const sets = activeSynced.slice(1).map((p) => new Set(p.ownedGames.map((g) => g.appId)));
      for (const [appId, name] of firstMap.entries()) {
        if (sets.every((s) => s.has(appId))) {
          sharedGames.push({ appId, name });
        }
      }
      sharedGames = sharedGames.slice(0, 120);
    }

    res.json({
      profiles: resolved.map((r, idx) => ({
        input: inputs[idx],
        synced: r.synced,
        personaName: r.personaName || inputs[idx],
        avatarUrl: r.avatarUrl || '',
        steamId64: r.steamId64 || '',
        ownedCount: r.ownedGames.length,
        isPrivate: Boolean(r.isPrivate),
        message: r.error || r.message || '',
      })),
      sharedAppIds: sharedGames.map((g) => g.appId),
      sharedOwnedGames: sharedGames,
    });
  });

  app.get('/api/steam-game/:appId', async (req: Request, res: Response) => {
    const appId = String(req.params.appId || '').trim();
    if (!/^[0-9]{1,10}$/.test(appId)) {
      res.status(400).json({ error: 'Invalid Steam App ID.' });
      return;
    }

    const { cc } = parseCurrencyParam(req.query.currency, req.query.cc);
    const cacheKey = `${cc}:${appId}`;
    const now = Date.now();
    const cached = steamGameCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      res.json(cached.data);
      return;
    }

    const [detailsRaw, reviewsRaw, cheapSharkRatingRaw] = await Promise.all([
      fetchJsonWithTimeout<
        Record<
          string,
          {
            success?: boolean;
            data?: {
              is_free?: boolean;
              short_description?: string;
              about_the_game?: string;
              developers?: string[];
              publishers?: string[];
              release_date?: { date?: string };
              genres?: Array<{ description?: string }>;
              categories?: Array<{ description?: string }>;
              screenshots?: Array<{ path_thumbnail?: string; path_full?: string }>;
              movies?: Array<{
                id?: number | string;
                name?: string;
                thumbnail?: string;
                hls_h264?: string;
                mp4?: { max?: string; '480'?: string };
                webm?: { max?: string; '480'?: string };
              }>;
              metacritic?: { score?: number; url?: string };
              recommendations?: { total?: number };
              pc_requirements?: { minimum?: string; recommended?: string } | unknown[];
              price_overview?: {
                final_formatted?: string;
                initial_formatted?: string;
                discount_percent?: number;
              };
            };
          }
        >
      >(`https://store.steampowered.com/api/appdetails?appids=${appId}&cc=${cc}&l=english`),
      fetchJsonWithTimeout<{
        success?: number;
        query_summary?: {
          review_score_desc?: string;
          total_reviews?: number;
          total_positive?: number;
        };
      }>(`https://store.steampowered.com/appreviews/${appId}?json=1&num_per_page=0&language=all`),
      fetchJsonWithTimeout<
        Array<{
          gameID?: string | null;
          steamRatingText?: string | null;
          steamRatingPercent?: string | null;
          steamRatingCount?: string | null;
          metacriticScore?: string | null;
        }>
      >(`https://www.cheapshark.com/api/1.0/deals?steamAppID=${appId}&pageSize=1`),
    ]);

    const appData = detailsRaw?.[appId]?.success ? detailsRaw[appId].data : undefined;
    if (!appData) {
      res.status(404).json({ error: 'Steam metadata unavailable.' });
      return;
    }

    const screenshots = Array.isArray(appData.screenshots)
      ? appData.screenshots
          .map((s) => safeAllowlistedThumbUrl(s.path_full || s.path_thumbnail))
          .filter((u): u is string => Boolean(u))
          .slice(0, 6)
      : [];

    const trailers: SteamTrailerInfo[] = Array.isArray(appData.movies)
      ? appData.movies
          .slice(0, 4)
          .map((m, idx) => ({
            id: String(m.id || `trailer-${idx}`),
            name: decodeHtmlEntities(String(m.name || `Official Trailer ${idx + 1}`)).slice(0, 100),
            thumbnail: safeAllowlistedThumbUrl(m.thumbnail),
            hlsUrl: safeAllowlistedVideoUrl(m.hls_h264),
            mp4Url: safeAllowlistedVideoUrl(m.mp4?.max || m.mp4?.['480']),
            webmUrl: safeAllowlistedVideoUrl(m.webm?.max || m.webm?.['480']),
          }))
          .filter((t) => Boolean(t.hlsUrl || t.mp4Url || t.webmUrl))
      : [];

    const genres = Array.isArray(appData.genres)
      ? appData.genres
          .map((g) => String(g.description || '').trim())
          .filter(Boolean)
          .slice(0, 4)
      : [];

    const categories = Array.isArray(appData.categories)
      ? appData.categories
          .map((c) => String(c.description || '').trim())
          .filter(Boolean)
          .slice(0, 5)
      : [];

    const developers = Array.isArray(appData.developers)
      ? appData.developers.map((d) => String(d).trim()).filter(Boolean).slice(0, 3)
      : [];

    const publishers = Array.isArray(appData.publishers)
      ? appData.publishers.map((p) => String(p).trim()).filter(Boolean).slice(0, 3)
      : [];

    const reqObj =
      appData.pc_requirements && !Array.isArray(appData.pc_requirements)
        ? appData.pc_requirements
        : undefined;

    const csRating = Array.isArray(cheapSharkRatingRaw) ? cheapSharkRatingRaw[0] : undefined;
    const rawTotalReviews = Number(reviewsRaw?.query_summary?.total_reviews || 0);
    const rawTotalPositive = Number(reviewsRaw?.query_summary?.total_positive || 0);
    const csReviewCount = Number(csRating?.steamRatingCount || 0);
    const csPercent = Number(csRating?.steamRatingPercent || 0);
    const appRecTotal = Number(appData.recommendations?.total || 0);

    const totalReviews =
      rawTotalReviews > 0
        ? rawTotalReviews
        : csReviewCount > 0
          ? csReviewCount
          : appRecTotal;

    const positivePercent =
      rawTotalReviews > 0
        ? Math.round((rawTotalPositive / rawTotalReviews) * 100)
        : csPercent > 0 && csPercent <= 100
          ? Math.round(csPercent)
          : null;

    const totalPositive =
      rawTotalPositive > 0
        ? rawTotalPositive
        : positivePercent !== null && totalReviews > 0
          ? Math.round((totalReviews * positivePercent) / 100)
          : 0;

    const reviewDescRaw =
      reviewsRaw?.query_summary?.review_score_desc || csRating?.steamRatingText || '';

    const csMetacritic = Number(csRating?.metacriticScore || 0);
    const metacriticScore =
      typeof appData.metacritic?.score === 'number' && appData.metacritic.score > 0
        ? appData.metacritic.score
        : csMetacritic > 0
          ? csMetacritic
          : null;

    const cleanShort = decodeHtmlEntities(
      String(appData.short_description || '').replace(/<[^>]*>/g, '')
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 320);

    const cleanAbout = decodeHtmlEntities(
      String(appData.about_the_game || appData.short_description || '').replace(/<[^>]*>/g, ' ')
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 900);

    const priceInfo: SteamPriceInfo | null = appData.is_free
      ? { price: 'Free', initialPrice: '', discountPercent: 0 }
      : appData.price_overview?.final_formatted
        ? {
            price: String(appData.price_overview.final_formatted).replace(/\s+/g, ''),
            initialPrice: String(appData.price_overview.initial_formatted || '').replace(/\s+/g, ''),
            discountPercent: Number(appData.price_overview.discount_percent || 0),
          }
        : null;

    const historicalLow = await lookupHistoricalLowForApp(appId, csRating?.gameID || null);

    const preview: SteamGamePreview = {
      appId,
      releaseDate: String(appData.release_date?.date || '').slice(0, 40),
      shortDescription: cleanShort,
      fullDescription: cleanAbout || cleanShort,
      developers,
      publishers,
      genres,
      categories,
      screenshots,
      trailers,
      reviewDesc: String(reviewDescRaw).slice(0, 40),
      totalReviews,
      totalPositive,
      positivePercent,
      metacriticScore,
      metacriticUrl: safeHttpsUrl(appData.metacritic?.url),
      minimumSpecs: parseSteamPcRequirementsHtml(reqObj?.minimum),
      recommendedSpecs: parseSteamPcRequirementsHtml(reqObj?.recommended),
      priceInfo,
      historicalLow,
    };

    steamGameCache.set(cacheKey, {
      expiresAt: now + 30 * 60 * 1000,
      data: preview,
    });

    res.json(preview);
  });

  interface DiscoveredGameRecord {
    id: string;
    studioId: string;
    studioName: string;
    title: string;
    year: string;
    releaseDateFallback: string;
    category: string;
    tags: string[];
    reviewFallback: string;
    summary: string;
    steamAppId: string;
    coverImage: string;
    heroBannerImage?: string;
    fallbackImages: string[];
    price: string;
    discoveredAt: string;
  }

  const DISCOVERED_GAMES_PATH = path.join(CACHE_DIR, 'discovered-games.json');
  const discoverRateWindow = new Map<string, { count: number; resetAt: number }>();

  function loadDiscoveredGames(): DiscoveredGameRecord[] {
    if (!fs.existsSync(DISCOVERED_GAMES_PATH)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(DISCOVERED_GAMES_PATH, 'utf-8'));
      return Array.isArray(parsed) ? (parsed as DiscoveredGameRecord[]) : [];
    } catch {
      return [];
    }
  }

  function saveDiscoveredGames(records: DiscoveredGameRecord[]): void {
    try {
      const tmp = `${DISCOVERED_GAMES_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(records.slice(0, 500), null, 2), 'utf-8');
      fs.renameSync(tmp, DISCOVERED_GAMES_PATH);
    } catch (err) {
      console.error('Failed to persist discovered games:', err);
    }
  }

  function resolveStudioFromPublisher(publishers: string[], developers: string[]): { studioId: string; studioName: string } {
    const joined = `${publishers.join(' ')} ${developers.join(' ')}`.toLowerCase();
    if (/rockstar/.test(joined)) return { studioId: 'rockstar', studioName: 'Rockstar Games' };
    if (/electronic arts|ea sports|respawn|bioware|dice|criterion|popcap/.test(joined)) return { studioId: 'ea', studioName: 'Electronic Arts' };
    if (/ubisoft/.test(joined)) return { studioId: 'ubisoft', studioName: 'Ubisoft' };
    if (/cd projekt|cdpr|gog\.com/.test(joined)) return { studioId: 'cdpr', studioName: 'CD PROJEKT RED & Partner AAA' };
    if (/\bvalve\b/.test(joined)) return { studioId: 'valve', studioName: 'Valve' };
    if (/playstation|sony interactive|insomniac|naughty dog|santa monica studio|guerrilla|nixxes/.test(joined)) return { studioId: 'playstation', studioName: 'PlayStation PC' };
    if (/bethesda|id software|arkane|machinegames|zenimax|tango gameworks/.test(joined)) return { studioId: 'bethesda', studioName: 'Bethesda Softworks' };
    if (/capcom/.test(joined)) return { studioId: 'capcom', studioName: 'Capcom' };
    if (/xbox game studios|microsoft|playground games|obsidian|ninja theory|343 industries|the coalition|mojang|activision|blizzard/.test(joined)) return { studioId: 'xbox', studioName: 'Xbox Game Studios' };
    if (/square enix|eidos/.test(joined)) return { studioId: 'square-enix', studioName: 'Square Enix' };
    if (/\b2k\b|firaxis|gearbox|hangar 13|irrational games/.test(joined)) return { studioId: '2k', studioName: '2K Games' };
    if (/bandai namco|fromsoftware/.test(joined)) return { studioId: 'bandai-namco', studioName: 'Bandai Namco' };
    return {
      studioId: 'community-verified',
      studioName: publishers[0] || developers[0] || 'Global PC Catalog',
    };
  }

  function normalizeSearchText(input: string): string {
    return input
      .toLowerCase()
      .replace(/[™®©:'’\-_.,!?/]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function scoreTitleRelevance(queryText: string, candidateTitle: string): number {
    const qNorm = normalizeSearchText(queryText);
    const tNorm = normalizeSearchText(candidateTitle);
    if (!qNorm || !tNorm) return 0;
    if (qNorm === tNorm) return 100;
    if (tNorm.startsWith(qNorm)) return 85;
    if (tNorm.includes(qNorm) && qNorm.length >= 4) return 75;

    const qTokens = qNorm.split(' ').filter((w) => w.length >= 2);
    if (qTokens.length === 0) return 0;
    const tWords = new Set(tNorm.split(' ').filter(Boolean));
    let matched = 0;
    for (const tok of qTokens) {
      if (tWords.has(tok) || (tok.length >= 4 && tNorm.includes(tok))) {
        matched++;
      }
    }
    const ratio = matched / qTokens.length;
    if (ratio >= 0.75) return 65;
    if (ratio >= 0.5 && qTokens.length >= 2) return 45;
    if (matched >= 1 && qTokens.length === 1 && qTokens[0].length >= 4) return 40;
    return 0;
  }

  app.get('/api/discovered-games', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({ games: loadDiscoveredGames() });
  });

  app.delete('/api/discovered-games/:appId', mutationRateLimit, requireOwnerAuth, (req: Request, res: Response) => {
    const appId = String(req.params.appId || '').trim();
    if (!/^[0-9]{2,16}$/.test(appId)) {
      res.status(400).json({ error: 'Invalid Steam App ID.' });
      return;
    }
    const existingList = loadDiscoveredGames();
    const filtered = existingList.filter((item) => item.steamAppId !== appId);
    const removed = filtered.length !== existingList.length;
    if (removed) {
      saveDiscoveredGames(filtered);
    }
    res.json({ removed, appId });
  });

  app.post('/api/discover-game', async (req: Request, res: Response) => {
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (rawQuery.length < 2 || rawQuery.length > 80) {
      res.status(400).json({ status: 'invalid', message: 'Please enter 2 to 80 characters to search.' });
      return;
    }

    const clientKey = String(req.ip || 'visitor');
    const now = Date.now();
    if (discoverRateWindow.size > 500) {
      for (const [k, v] of discoverRateWindow) {
        if (v.resetAt <= now) discoverRateWindow.delete(k);
      }
    }
    const rate = discoverRateWindow.get(clientKey);
    if (rate && rate.resetAt > now) {
      if (rate.count >= 25) {
        res.status(429).json({ status: 'rate_limited', message: 'Too many world catalog searches. Please wait a moment.' });
        return;
      }
      rate.count += 1;
    } else {
      discoverRateWindow.set(clientKey, { count: 1, resetAt: now + 5 * 60 * 1000 });
    }

    // Check existing global discovered catalog first
    const existingList = loadDiscoveredGames();
    const existingMatch = existingList.find(
      (item) =>
        item.steamAppId === rawQuery ||
        normalizeSearchText(item.title) === normalizeSearchText(rawQuery) ||
        scoreTitleRelevance(rawQuery, item.title) >= 75
    );
    if (existingMatch) {
      res.json({
        status: 'already_discovered',
        game: existingMatch,
        message: `${existingMatch.title} is already synced in the global catalog.`,
      });
      return;
    }

    // If user typed a numeric Steam App ID directly, verify that ID directly
    const candidateIds: Array<{ id: string; score: number }> = [];
    if (/^[0-9]{2,9}$/.test(rawQuery)) {
      candidateIds.push({ id: rawQuery, score: 100 });
    } else {
      const searchUrl = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(rawQuery)}&l=english&cc=in`;
      const searchRes = await fetchJsonWithTimeout<{
        total?: number;
        items?: Array<{ id?: number; name?: string; type?: string }>;
      }>(searchUrl, 6000);

      const items = Array.isArray(searchRes?.items) ? searchRes.items : [];
      for (const candidate of items.slice(0, 8)) {
        if (!candidate.id || !candidate.name) continue;
        const relevance = scoreTitleRelevance(rawQuery, candidate.name);
        if (relevance >= 40) {
          candidateIds.push({ id: String(candidate.id), score: relevance });
        }
      }
      candidateIds.sort((a, b) => b.score - a.score);
    }

    for (const candidate of candidateIds.slice(0, 4)) {
      const detailsRaw = await fetchJsonWithTimeout<
        Record<
          string,
          {
            success?: boolean;
            data?: {
              type?: string;
              name?: string;
              is_free?: boolean;
              short_description?: string;
              header_image?: string;
              developers?: string[];
              publishers?: string[];
              platforms?: { windows?: boolean };
              release_date?: { date?: string };
              genres?: Array<{ description?: string }>;
              screenshots?: Array<{ path_full?: string; path_thumbnail?: string }>;
              price_overview?: { final_formatted?: string };
            };
          }
        >
      >(`https://store.steampowered.com/api/appdetails?appids=${candidate.id}&cc=in&l=english`, 6000);

      const d = detailsRaw?.[candidate.id]?.success ? detailsRaw[candidate.id].data : undefined;
      if (!d || d.type !== 'game' || !d.name) continue;
      // Ensure it is actually a PC release or Steam store release with valid cover
      const coverThumb = safeAllowlistedThumbUrl(d.header_image);
      if (!coverThumb) continue;

      // Double-check if already saved by exact Steam App ID
      const byAppId = existingList.find((item) => item.steamAppId === candidate.id);
      if (byAppId) {
        res.json({
          status: 'already_discovered',
          game: byAppId,
          message: `${byAppId.title} is already synced in the global catalog.`,
        });
        return;
      }

      const [reviewsRaw, browseRaw] = await Promise.all([
        fetchJsonWithTimeout<{
          query_summary?: { review_score_desc?: string };
        }>(`https://store.steampowered.com/appreviews/${candidate.id}?json=1&num_per_page=0&language=all`),
        fetchJsonWithTimeout<{
          response?: {
            store_items?: Array<{
              assets?: { asset_url_format?: string; library_hero?: string };
            }>;
          };
        }>(
          `https://api.steampowered.com/IStoreBrowseService/GetItems/v1?input_json=${encodeURIComponent(
            JSON.stringify({
              ids: [{ appid: Number(candidate.id) }],
              context: { country_code: 'IN' },
              data_request: { include_assets: true },
            })
          )}`
        ),
      ]);

      const assets = browseRaw?.response?.store_items?.[0]?.assets;
      let heroThumb: string | undefined;
      if (assets?.asset_url_format && assets?.library_hero) {
        const heroRawUrl = `https://shared.fastly.steamstatic.com/store_item_assets/${assets.asset_url_format.replace(
          '${FILENAME}',
          assets.library_hero
        )}`;
        heroThumb = safeAllowlistedThumbUrl(heroRawUrl) || undefined;
      }

      const developers = Array.isArray(d.developers) ? d.developers.filter(Boolean) : [];
      const publishers = Array.isArray(d.publishers) ? d.publishers.filter(Boolean) : [];
      const { studioId, studioName } = resolveStudioFromPublisher(publishers, developers);
      const genres = Array.isArray(d.genres)
        ? d.genres.map((g) => String(g.description || '').trim()).filter(Boolean)
        : [];
      const releaseStr = String(d.release_date?.date || 'PC Release').slice(0, 40);
      const yearMatch = releaseStr.match(/(19[89][0-9]|20[0-3][0-9])/);
      const cleanName = decodeHtmlEntities(d.name).replace(/[™®©]/g, '').trim();
      const slug =
        cleanName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 42) || 'steam-game';

      const shots = Array.isArray(d.screenshots)
        ? d.screenshots
            .map((s) => safeAllowlistedThumbUrl(s.path_full || s.path_thumbnail))
            .filter((u): u is string => Boolean(u))
            .slice(0, 4)
        : [];

      const record: DiscoveredGameRecord = {
        id: `${slug}-${candidate.id}`,
        studioId,
        studioName,
        title: cleanName,
        year: yearMatch ? yearMatch[1] : '2025',
        releaseDateFallback: releaseStr,
        category: genres[0] || 'Action Adventure',
        tags: Array.from(new Set([...genres, 'PC x64', 'Global Discovery'])).slice(0, 4),
        reviewFallback: reviewsRaw?.query_summary?.review_score_desc || 'Verified on Steam',
        summary:
          decodeHtmlEntities(String(d.short_description || '').replace(/<[^>]*>/g, ''))
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 220) || `${cleanName} verified PC release on Steam.`,
        steamAppId: candidate.id,
        coverImage: coverThumb,
        heroBannerImage: heroThumb,
        fallbackImages: shots.length > 0 ? [coverThumb, ...shots] : [coverThumb],
        price: d.is_free
          ? 'Free'
          : d.price_overview?.final_formatted
            ? String(d.price_overview.final_formatted).replace(/\s+/g, '')
            : 'Store Price',
        discoveredAt: new Date().toISOString(),
      };

      const nextList = [record, ...existingList];
      saveDiscoveredGames(nextList);

      res.status(201).json({
        status: 'added',
        game: record,
        message: `Verified "${record.title}" (Steam ID ${record.steamAppId}) and added globally for all visitors.`,
      });
      return;
    }

    res.status(404).json({
      status: 'not_found',
      message: `No real-world verified PC game found matching "${rawQuery}". Check the spelling or try another title.`,
    });
  });

  const appCoverCache = new Map<string, { expiresAt: number; coverUrl: string | null }>();

  app.get('/api/resolve-app-cover', async (req: Request, res: Response) => {
    const rawTitle = typeof req.query.title === 'string' ? req.query.title.trim().slice(0, 120) : '';
    const rawDownloadUrl =
      typeof req.query.downloadUrl === 'string' ? req.query.downloadUrl.trim().slice(0, 300) : '';

    if (!rawTitle && !rawDownloadUrl) {
      res.json({ coverUrl: null });
      return;
    }

    const cleanTitle = rawTitle
      .replace(/[—–-].*$/, '')
      .replace(/\b(win64|x64|64-bit|setup|installer|portable|repack|pc|app|build|v\d+(\.\d+)*)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    const cacheKey = `${cleanTitle.toLowerCase()}||${rawDownloadUrl.toLowerCase()}`;
    const now = Date.now();
    const cached = appCoverCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      res.json({ coverUrl: cached.coverUrl });
      return;
    }

    let resolved: string | null = null;

    // 1. Check explicit GitHub repository URL for official social OpenGraph banner or owner avatar
    const ghMatch = rawDownloadUrl.match(/^https:\/\/github\.com\/([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)/i);
    if (ghMatch && !resolved) {
      const owner = ghMatch[1];
      const repo = ghMatch[2].replace(/\.git$/i, '');
      const ghOg = `https://opengraph.githubassets.com/1/${owner}/${repo}`;
      resolved = safeAllowlistedThumbUrl(ghOg);
    }

    // 2. Check Steam Store search for matching real PC app / utility / game
    if (!resolved && cleanTitle.length >= 2) {
      const steamSearch = await fetchJsonWithTimeout<{
        items?: Array<{ id?: number; name?: string; tiny_image?: string }>;
      }>(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(cleanTitle)}&l=english&cc=in`, 4500);

      const best = (steamSearch?.items || []).find(
        (item) => item.id && item.name && scoreTitleRelevance(cleanTitle, item.name) >= 65
      );
      if (best?.id) {
        resolved = safeAllowlistedThumbUrl(
          `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${best.id}/header.jpg`
        );
      }
    }

    // 3. Check Wikipedia REST summary for official software logo or game box art
    if (!resolved && cleanTitle.length >= 2) {
      const wikiSlug = encodeURIComponent(cleanTitle.replace(/\s+/g, '_'));
      const wikiSummary = await fetchJsonWithTimeout<{
        originalimage?: { source?: string };
        thumbnail?: { source?: string };
      }>(`https://en.wikipedia.org/api/rest_v1/page/summary/${wikiSlug}`, 4500);

      const wikiImg = wikiSummary?.originalimage?.source || wikiSummary?.thumbnail?.source;
      if (wikiImg) {
        resolved = safeAllowlistedThumbUrl(wikiImg);
      }
    }

    appCoverCache.set(cacheKey, { expiresAt: now + ONE_DAY_MS, coverUrl: resolved });
    res.json({ coverUrl: resolved });
  });

  interface CachedThumbEntry {
    body: Buffer | null;
    contentType: string;
    status: number;
    expiresAt: number;
  }
  const THUMB_MAX_ENTRIES = 180;
  const THUMB_MAX_CACHE_BYTES = 2 * 1024 * 1024;
  const THUMB_OK_TTL_MS = 24 * 60 * 60 * 1000;
  const THUMB_ERR_TTL_MS = 60 * 1000;
  const thumbCache = new Map<string, CachedThumbEntry>();
  const thumbInFlight = new Map<string, Promise<CachedThumbEntry>>();

  function setThumbCache(key: string, entry: CachedThumbEntry): void {
    if (thumbCache.has(key)) thumbCache.delete(key);
    thumbCache.set(key, entry);
    if (thumbCache.size > THUMB_MAX_ENTRIES) {
      const oldestKey = thumbCache.keys().next().value;
      if (oldestKey) thumbCache.delete(oldestKey);
    }
  }

  app.get('/api/thumb', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).end();
      return;
    }

    if (
      parsed.protocol !== 'https:' ||
      parsed.port !== '' ||
      !ALLOWED_IMAGE_HOSTS.has(parsed.hostname.toLowerCase())
    ) {
      res.status(403).end();
      return;
    }

    const cacheKey = parsed.toString();
    const now = Date.now();
    const cached = thumbCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      if (cached.body && cached.status === 200) {
        res.setHeader('Content-Type', cached.contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Thumb-Cache', 'HIT');
        res.send(cached.body);
      } else {
        res.setHeader('Cache-Control', 'public, max-age=60');
        res.status(cached.status).end();
      }
      return;
    }

    let pending = thumbInFlight.get(cacheKey);
    if (!pending) {
      pending = (async (): Promise<CachedThumbEntry> => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          const upstream = await fetch(cacheKey, {
            signal: controller.signal,
            redirect: 'follow',
            headers: {
              'User-Agent': 'GamersParadise-AssetProxy/1.0 (https://github.com/gamers-paradise)',
            },
          });
          if (upstream.url) {
            try {
              const finalUrl = new URL(upstream.url);
              if (
                finalUrl.protocol !== 'https:' ||
                finalUrl.port !== '' ||
                !ALLOWED_IMAGE_HOSTS.has(finalUrl.hostname.toLowerCase())
              ) {
                return { body: null, contentType: '', status: 403, expiresAt: Date.now() + THUMB_ERR_TTL_MS };
              }
            } catch {
              return { body: null, contentType: '', status: 502, expiresAt: Date.now() + THUMB_ERR_TTL_MS };
            }
          }
          if (!upstream.ok) {
            const errStatus = upstream.status === 429 ? 502 : 404;
            return { body: null, contentType: '', status: errStatus, expiresAt: Date.now() + THUMB_ERR_TTL_MS };
          }
          const contentType = upstream.headers.get('content-type') || '';
          if (!contentType.toLowerCase().startsWith('image/')) {
            return { body: null, contentType: '', status: 415, expiresAt: Date.now() + THUMB_ERR_TTL_MS };
          }
          const arrayBuf = await upstream.arrayBuffer();
          if (arrayBuf.byteLength > 5 * 1024 * 1024) {
            return { body: null, contentType: '', status: 413, expiresAt: Date.now() + THUMB_ERR_TTL_MS };
          }
          const buf = Buffer.from(arrayBuf);
          const entry: CachedThumbEntry = {
            body: buf,
            contentType,
            status: 200,
            expiresAt: Date.now() + THUMB_OK_TTL_MS,
          };
          if (buf.byteLength <= THUMB_MAX_CACHE_BYTES) {
            setThumbCache(cacheKey, entry);
          }
          return entry;
        } catch {
          return { body: null, contentType: '', status: 502, expiresAt: Date.now() + THUMB_ERR_TTL_MS };
        } finally {
          clearTimeout(timer);
        }
      })();

      thumbInFlight.set(cacheKey, pending);
      void pending.then((entry) => {
        if (entry.status !== 200) {
          setThumbCache(cacheKey, entry);
        }
        thumbInFlight.delete(cacheKey);
      });
    }

    const result = await pending;
    if (result.body && result.status === 200) {
      res.setHeader('Content-Type', result.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Thumb-Cache', 'MISS');
      res.send(result.body);
    } else {
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.status(result.status).end();
    }
  });

  async function refreshSteamLibraryPrices(
    ids: string[],
    cc: 'in' | 'us' | 'de' = 'in'
  ): Promise<Record<string, SteamPriceInfo | null>> {
    const now = Date.now();
    const expiresAt = now + ONE_DAY_MS;
    const result: Record<string, SteamPriceInfo | null> = {};
    const chunks: string[][] = [];
    for (let i = 0; i < ids.length; i += 35) {
      chunks.push(ids.slice(i, i + 35));
    }

    for (const chunk of chunks) {
      const rawPrices = await fetchJsonWithTimeout<
        Record<
          string,
          {
            success?: boolean;
            data?:
              | {
                  price_overview?: {
                    final_formatted?: string;
                    initial_formatted?: string;
                    discount_percent?: number;
                  };
                }
              | unknown[];
          }
        >
      >(
        `https://store.steampowered.com/api/appdetails?appids=${chunk.join(',')}&cc=${cc}&filters=price_overview`
      );

      for (const id of chunk) {
        const entry = rawPrices?.[id];
        const dataObj =
          entry?.success && entry.data && !Array.isArray(entry.data)
            ? entry.data.price_overview
            : undefined;
        const info: SteamPriceInfo | null = dataObj?.final_formatted
          ? {
              price: String(dataObj.final_formatted).replace(/\s+/g, ''),
              initialPrice: String(dataObj.initial_formatted || '').replace(/\s+/g, ''),
              discountPercent: Number(dataObj.discount_percent || 0),
            }
          : null;

        result[id] = info;
        steamPriceCache.set(`${cc}:${id}`, { expiresAt, data: info });
      }
    }

    return result;
  }

  async function runDailySync(): Promise<GamingFeedPayload> {
    if (syncInFlight) return syncInFlight;

    syncInFlight = (async () => {
      const now = Date.now();
      const syncDateKey = getTodayKey();
      const nextScheduledAt = new Date(now + ONE_DAY_MS).toISOString();

      const [
        cheapSharkRaw,
        epicFreeRaw,
        gamerPowerRaw,
        newsCyberRaw,
        newsCsRaw,
        newsGtaRaw,
        newsRdrRaw,
        newsGowRaw,
        newsWitcherRaw,
        libraryPrices,
      ] = await Promise.all([
        fetchJsonWithTimeout<
          Array<{
            dealID?: string;
            gameID?: string;
            title?: string;
            storeID?: string;
            steamAppID?: string | null;
            thumb?: string;
            salePrice?: string;
            normalPrice?: string;
            savings?: string;
          }>
        >('https://www.cheapshark.com/api/1.0/deals?storeID=1,25&pageSize=12&sortBy=Savings&onSale=1'),
        fetchJsonWithTimeout<{
          data?: {
            Catalog?: {
              searchStore?: {
                elements?: Array<{
                  id?: string;
                  title?: string;
                  productSlug?: string;
                  urlSlug?: string;
                  catalogNs?: { mappings?: Array<{ pageSlug?: string }> };
                  keyImages?: Array<{ type?: string; url?: string }>;
                  price?: {
                    totalPrice?: {
                      discountPrice?: number;
                      fmtPrice?: { originalPrice?: string; discountPrice?: string };
                    };
                  };
                  promotions?: {
                    promotionalOffers?: Array<{
                      promotionalOffers?: Array<{
                        endDate?: string;
                        discountSetting?: { discountPercentage?: number };
                      }>;
                    }>;
                    upcomingPromotionalOffers?: Array<{
                      promotionalOffers?: Array<{
                        startDate?: string;
                        discountSetting?: { discountPercentage?: number };
                      }>;
                    }>;
                  };
                }>;
              };
            };
          };
        }>('https://store-site-backend-static-ipv4.ak.epicgames.com/freeGamesPromotions?locale=en-US&country=IN&allowCountries=IN'),
        fetchJsonWithTimeout<
          Array<{
            id?: number;
            title?: string;
            platforms?: string;
            worth?: string;
            thumbnail?: string;
            open_giveaway_url?: string;
            end_date?: string;
          }>
        >('https://www.gamerpower.com/api/giveaways?platform=pc&type=game&sort-by=popularity'),
        fetchJsonWithTimeout<{
          appnews?: {
            newsitems?: Array<{ gid?: string; title?: string; feedlabel?: string; date?: number; url?: string; appid?: number }>;
          };
        }>('https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=1091500&count=3&maxlength=140&feeds=steam_community_announcements,pcgamer,rockpapershotgun,eurogamer'),
        fetchJsonWithTimeout<{
          appnews?: {
            newsitems?: Array<{ gid?: string; title?: string; feedlabel?: string; date?: number; url?: string; appid?: number }>;
          };
        }>('https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=730&count=3&maxlength=140&feeds=steam_community_announcements,pcgamer,rockpapershotgun,eurogamer'),
        fetchJsonWithTimeout<{
          appnews?: {
            newsitems?: Array<{ gid?: string; title?: string; feedlabel?: string; date?: number; url?: string; appid?: number }>;
          };
        }>('https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=271590&count=3&maxlength=140&feeds=steam_community_announcements,pcgamer,rockpapershotgun,eurogamer'),
        fetchJsonWithTimeout<{
          appnews?: {
            newsitems?: Array<{ gid?: string; title?: string; feedlabel?: string; date?: number; url?: string; appid?: number }>;
          };
        }>('https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=1174180&count=2&maxlength=140&feeds=steam_community_announcements,pcgamer,rockpapershotgun,eurogamer'),
        fetchJsonWithTimeout<{
          appnews?: {
            newsitems?: Array<{ gid?: string; title?: string; feedlabel?: string; date?: number; url?: string; appid?: number }>;
          };
        }>('https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=2322010&count=2&maxlength=140&feeds=steam_community_announcements,pcgamer,rockpapershotgun,eurogamer'),
        fetchJsonWithTimeout<{
          appnews?: {
            newsitems?: Array<{ gid?: string; title?: string; feedlabel?: string; date?: number; url?: string; appid?: number }>;
          };
        }>('https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=292030&count=2&maxlength=140&feeds=steam_community_announcements,pcgamer,rockpapershotgun,eurogamer'),
        refreshSteamLibraryPrices(DAILY_SYNC_APP_IDS),
      ]);

      const slicedDeals = Array.isArray(cheapSharkRaw)
        ? cheapSharkRaw.filter((d) => d.dealID && d.title).slice(0, 9)
        : [];
      const csGameIds = Array.from(
        new Set(slicedDeals.map((d) => String(d.gameID || '').trim()).filter((id) => /^[0-9]+$/.test(id)))
      );
      const csGamesHistory = csGameIds.length > 0
        ? await fetchJsonWithTimeout<
            Record<string, { cheapestPriceEver?: { price?: string; date?: number } }>
          >(`https://www.cheapshark.com/api/1.0/games?ids=${csGameIds.join(',')}`, 4000)
        : null;

      const deals: DealItem[] = slicedDeals.map((d) => {
        const steamBanner =
          d.steamAppID && /^[0-9]+$/.test(String(d.steamAppID))
            ? `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${d.steamAppID}/header.jpg`
            : null;
        const saleNum = d.salePrice ? Number(d.salePrice) : NaN;
        const normalNum = d.normalPrice ? Number(d.normalPrice) : NaN;
        const hist = d.gameID ? csGamesHistory?.[String(d.gameID)]?.cheapestPriceEver : undefined;
        const cheapestNum = hist?.price ? Number(hist.price) : NaN;
        const cheapestTs = Number(hist?.date || 0);
        const cheapestDate =
          cheapestTs > 0
            ? new Date(cheapestTs * 1000).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
            : null;
        const isHistoricalLow =
          Number.isFinite(saleNum) && Number.isFinite(cheapestNum) && saleNum <= cheapestNum + 0.25;

        return {
          id: String(d.dealID),
          title: String(d.title).slice(0, 100),
          store: d.storeID === '25' ? 'Epic Games' : 'Steam',
          steamAppId: d.steamAppID ? String(d.steamAppID) : null,
          salePrice: d.salePrice === '0.00' ? 'Free' : d.salePrice ? `$${d.salePrice}` : 'On Sale',
          normalPrice: d.normalPrice ? `$${d.normalPrice}` : '',
          salePriceUsd: Number.isFinite(saleNum) ? saleNum : null,
          normalPriceUsd: Number.isFinite(normalNum) ? normalNum : null,
          cheapestPriceUsd: Number.isFinite(cheapestNum) ? cheapestNum : null,
          cheapestDate,
          isHistoricalLow,
          savingsPercent: Math.round(Number(d.savings || 0)),
          url: `https://www.cheapshark.com/redirect?dealID=${encodeURIComponent(String(d.dealID))}`,
          imageUrl: safeAllowlistedThumbUrl(steamBanner || d.thumb),
        };
      });

      const epicElements = epicFreeRaw?.data?.Catalog?.searchStore?.elements || [];
      const epicFreeItems: FreeStoreItem[] = [];
      for (const el of epicElements) {
        if (!el.title || !el.id) continue;
        const activeOffer = el.promotions?.promotionalOffers?.[0]?.promotionalOffers?.[0];
        const upcomingOffer = el.promotions?.upcomingPromotionalOffers?.[0]?.promotionalOffers?.[0];
        const isFreeNow =
          el.price?.totalPrice?.discountPrice === 0 ||
          activeOffer?.discountSetting?.discountPercentage === 0;
        const isUpcomingFree = upcomingOffer?.discountSetting?.discountPercentage === 0;
        if (!isFreeNow && !isUpcomingFree) continue;

        const slug =
          el.catalogNs?.mappings?.[0]?.pageSlug ||
          (el.productSlug && el.productSlug !== '[]' ? el.productSlug.replace('/home', '') : '') ||
          el.urlSlug ||
          '';
        const storeUrl = slug
          ? `https://store.epicgames.com/en-US/p/${encodeURIComponent(slug)}`
          : 'https://store.epicgames.com/en-US/free-games';
        const wideImg =
          el.keyImages?.find((k) => k.type === 'OfferImageWide' || k.type === 'Thumbnail')?.url ||
          el.keyImages?.[0]?.url;

        const rawDate = isFreeNow ? activeOffer?.endDate : upcomingOffer?.startDate;
        const formattedDate = rawDate
          ? new Date(rawDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : 'This Week';

        epicFreeItems.push({
          id: `epic-${el.id}`,
          title: String(el.title).slice(0, 100),
          store: 'Epic Games Store',
          status: isFreeNow ? 'Free Now' : 'Upcoming Free',
          originalPrice:
            el.price?.totalPrice?.fmtPrice?.originalPrice &&
            el.price.totalPrice.fmtPrice.originalPrice !== '0'
              ? String(el.price.totalPrice.fmtPrice.originalPrice)
              : 'Free Drop',
          endDate: isFreeNow ? `Ends ${formattedDate}` : `Unlocks ${formattedDate}`,
          url: storeUrl,
          imageUrl: safeAllowlistedThumbUrl(wideImg),
        });
      }

      // Append any 100% free Steam/Epic deals from CheapShark to keep Free Items rich
      for (const d of deals) {
        if (d.savingsPercent === 100 && epicFreeItems.length < 6) {
          epicFreeItems.push({
            id: `deal-free-${d.id}`,
            title: d.title,
            store: d.store,
            status: 'Free Now',
            originalPrice: d.normalPrice || 'Free',
            endDate: 'Limited Time',
            url: d.url,
            imageUrl: d.imageUrl,
          });
        }
      }

      const giveaways: GiveawayItem[] = Array.isArray(gamerPowerRaw)
        ? gamerPowerRaw
            .filter((g) => g.id && g.title && safeHttpsUrl(g.open_giveaway_url))
            .slice(0, 6)
            .map((g) => ({
              id: String(g.id),
              title: String(g.title).slice(0, 100),
              platform: String(g.platforms || 'PC').slice(0, 48),
              worth: g.worth && g.worth !== 'N/A' ? String(g.worth) : 'Free',
              url: safeHttpsUrl(g.open_giveaway_url) || 'https://store.epicgames.com/en-US/free-games',
              endDate: g.end_date && g.end_date !== 'N/A' ? String(g.end_date).slice(0, 16) : 'Limited time',
              imageUrl: safeAllowlistedThumbUrl(g.thumbnail),
            }))
        : [];

      const tagNewsItems = (
        items: Array<{ gid?: string; title?: string; feedlabel?: string; date?: number; url?: string; appid?: number }> | undefined,
        feedAppId: string,
        gameLabel: string
      ) => (items || []).map((item) => ({ item, feedAppId, gameLabel }));

      const rawNewsPools = [
        ...tagNewsItems(newsCyberRaw?.appnews?.newsitems, '1091500', 'Cyberpunk 2077'),
        ...tagNewsItems(newsCsRaw?.appnews?.newsitems, '730', 'Counter-Strike 2'),
        ...tagNewsItems(newsGtaRaw?.appnews?.newsitems, '3240220', 'Grand Theft Auto V'),
        ...tagNewsItems(newsRdrRaw?.appnews?.newsitems, '1174180', 'Red Dead Redemption 2'),
        ...tagNewsItems(newsGowRaw?.appnews?.newsitems, '2322010', 'God of War Ragnarök'),
        ...tagNewsItems(newsWitcherRaw?.appnews?.newsitems, '292030', 'The Witcher 3'),
      ];

      const resolveNewsMatch = (title: string, fallbackAppId: string, fallbackLabel: string) => {
        const t = title.toLowerCase();
        if (t.includes('cyberpunk') || t.includes('edgerunners') || t.includes('night city')) {
          return { appId: '1091500', gameLabel: 'Cyberpunk 2077' };
        }
        if (t.includes('counter-strike') || t.includes('cs2') || t.includes('pgl') || t.includes('major')) {
          return { appId: '730', gameLabel: 'Counter-Strike 2' };
        }
        if (t.includes('gta') || t.includes('grand theft auto') || t.includes('los santos')) {
          return { appId: '3240220', gameLabel: 'Grand Theft Auto V' };
        }
        if (t.includes('red dead') || t.includes('rdr')) {
          return { appId: '1174180', gameLabel: 'Red Dead Redemption 2' };
        }
        if (t.includes('witcher') || t.includes('geralt')) {
          return { appId: '292030', gameLabel: 'The Witcher 3' };
        }
        if (t.includes('god of war') || t.includes('ragnarök') || t.includes('ragnarok')) {
          return { appId: '2322010', gameLabel: 'God of War Ragnarök' };
        }
        return { appId: fallbackAppId, gameLabel: fallbackLabel };
      };

      const seenNewsIds = new Set<string>();
      const news: NewsItem[] = rawNewsPools
        .filter(({ item }) => {
          if (!item.gid || !item.title || !safeHttpsUrl(item.url) || seenNewsIds.has(String(item.gid))) {
            return false;
          }
          seenNewsIds.add(String(item.gid));
          return true;
        })
        .sort((a, b) => Number(b.item.date || 0) - Number(a.item.date || 0))
        .slice(0, 6)
        .map(({ item, feedAppId, gameLabel }) => {
          const matched = resolveNewsMatch(String(item.title), feedAppId, gameLabel);
          const feedSource = String(item.feedlabel || 'Community News').slice(0, 24);
          return {
            id: String(item.gid),
            title: String(item.title).slice(0, 120),
            source: `${matched.gameLabel} · ${feedSource}`.slice(0, 44),
            publishedAt: item.date
              ? new Date(item.date * 1000).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })
              : 'Recent',
            url: safeHttpsUrl(item.url) || 'https://store.steampowered.com/news/',
            imageUrl: safeAllowlistedThumbUrl(
              `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${matched.appId}/header.jpg`
            ),
          };
        });

      const fetchedAt = new Date(now).toISOString();
      const payload: GamingFeedPayload = {
        deals,
        freeItems: epicFreeItems.slice(0, 6),
        giveaways,
        news,
        fetchedAt,
        syncMeta: {
          lastUpdatedAt: fetchedAt,
          nextScheduledAt,
          syncDateKey,
          autoDailyEnabled: true,
        },
      };

      const expiresAt = now + ONE_DAY_MS;
      cachedFeed = { expiresAt, data: payload };
      savePersistedDailyCache(payload, libraryPrices, expiresAt);

      return payload;
    })().finally(() => {
      syncInFlight = null;
    });

    return syncInFlight;
  }

  interface DailyHubTrendingItem {
    steamAppId: string;
    title: string;
    heroUrl: string;
    portraitUrl: string;
    headerUrl: string;
    logoUrl: string;
    priceLabel: string;
    discountPercent: number;
    peakPlayers: number;
    genres: string[];
    shortDescription: string;
  }

  interface DailyDiscountRadarItem {
    steamAppId: string;
    title: string;
    salePrice: string;
    originalPrice: string;
    discountPercent: number;
    headerUrl: string;
    storeUrl: string;
    genres: string[];
    source: 'steam-specials' | 'catalog-radar';
  }

  interface DailyHubPayload {
    spotlightTrending: DailyHubTrendingItem[];
    discountRadar: DailyDiscountRadarItem[];
    syncMeta: SyncMeta;
  }

  const DAILY_HUB_CACHE_PATH = path.join(CACHE_DIR, 'daily-hub.json');
  let cachedDailyHub: { expiresAt: number; data: DailyHubPayload } | null = null;
  let dailyHubInFlight: Promise<DailyHubPayload> | null = null;
  let lastManualDailyHubMs = 0;

  const CURATED_AAA_RADAR_META: Record<string, { title: string; genres: string[] }> = {
    '3240220': { title: 'Grand Theft Auto V Enhanced', genres: ['Open-World Action', 'Crime'] },
    '1174180': { title: 'Red Dead Redemption 2', genres: ['Open-World Western', 'Story'] },
    '2668510': { title: 'Red Dead Redemption', genres: ['Western Action'] },
    '1091500': { title: 'Cyberpunk 2077', genres: ['Action RPG', 'Sci-Fi'] },
    '292030': { title: 'The Witcher 3: Wild Hunt', genres: ['Open-World RPG', 'Fantasy'] },
    '2322010': { title: 'God of War Ragnarök', genres: ['Action-Adventure', 'Mythology'] },
    '2215430': { title: "Ghost of Tsushima DIRECTOR'S CUT", genres: ['Samurai Action'] },
    '1817070': { title: "Marvel's Spider-Man Remastered", genres: ['Superhero Action'] },
    '1888930': { title: 'The Last of Us Part I', genres: ['Survival Action'] },
    '2050650': { title: 'Resident Evil 4', genres: ['Survival Horror'] },
    '2246340': { title: 'Monster Hunter Wilds', genres: ['Action RPG', 'Co-op'] },
    '1245620': { title: 'ELDEN RING', genres: ['Action RPG', 'Soulslike'] },
    '814380': { title: 'Sekiro: Shadows Die Twice', genres: ['Precision Action'] },
    '2358720': { title: 'Black Myth: Wukong', genres: ['Action RPG'] },
    '990080': { title: 'Hogwarts Legacy', genres: ['Open-World RPG'] },
    '234140': { title: 'Mad Max', genres: ['Vehicular Action'] },
    '920210': { title: 'LEGO Star Wars: The Skywalker Saga', genres: ['LEGO Adventure'] },
    '1774580': { title: 'STAR WARS Jedi: Survivor', genres: ['Action-Adventure'] },
    '782330': { title: 'DOOM Eternal', genres: ['FPS', 'Arena Shooter'] },
    '1716740': { title: 'Starfield', genres: ['Sci-Fi RPG'] },
    '1551360': { title: 'Forza Horizon 5', genres: ['Open-World Racing'] },
    '2909400': { title: 'FINAL FANTASY VII REBIRTH', genres: ['Action JRPG'] },
    '1778820': { title: 'TEKKEN 8', genres: ['3D Fighting'] },
    '1364780': { title: 'Street Fighter 6', genres: ['Fighting'] },
    '2183900': { title: 'Warhammer 40,000: Space Marine 2', genres: ['Third-Person Shooter'] },
    '2124490': { title: 'SILENT HILL 2', genres: ['Psychological Horror'] },
    '1659040': { title: 'HITMAN World of Assassination', genres: ['Stealth Action'] },
    '287700': { title: 'METAL GEAR SOLID V: THE PHANTOM PAIN', genres: ['Tactical Stealth'] },
    '3768760': { title: '007 First Light', genres: ['Espionage Action'] },
    '4080220': { title: 'EA SPORTS FC 27', genres: ['Football Sports'] },
    '2483190': { title: 'Forza Horizon 6', genres: ['Open-World Racing'] },
  };

  function loadPersistedDailyHubCache(): { expiresAt: number; data: DailyHubPayload } | null {
    if (!fs.existsSync(DAILY_HUB_CACHE_PATH)) return null;
    try {
      const parsed = JSON.parse(fs.readFileSync(DAILY_HUB_CACHE_PATH, 'utf-8')) as {
        hub?: DailyHubPayload;
        expiresAt?: number;
      };
      if (parsed.hub && parsed.expiresAt && parsed.expiresAt > Date.now()) {
        return { expiresAt: parsed.expiresAt, data: parsed.hub };
      }
    } catch {
      // Ignore corrupt cache and rebuild cleanly
    }
    return null;
  }

  function savePersistedDailyHubCache(hub: DailyHubPayload, expiresAt: number): void {
    try {
      const tmp = `${DAILY_HUB_CACHE_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ hub, expiresAt }), 'utf-8');
      fs.renameSync(tmp, DAILY_HUB_CACHE_PATH);
    } catch {
      // Best-effort disk persistence
    }
  }

  const DAILY_BLOCK_APP_IDS = new Set([
    '431960',  // Wallpaper Engine (not a game)
    '4165890', // Steam Frame hardware
    '4165910', // Steam Machine hardware
    '250820',  // SteamVR
    '480',     // Spacewar
  ]);

  function isCleanAaaTitle(name: string): boolean {
    return !/(sex|hentai|nsfw|porn|fetish|waifu|strip|adult|uncensored|drunken goddess|asian cats|rizz the goth)/i.test(
      name
    );
  }

  async function syncDailyHub(): Promise<DailyHubPayload> {
    if (dailyHubInFlight) return dailyHubInFlight;

    dailyHubInFlight = (async () => {
      const now = Date.now();
      const syncDateKey = getTodayKey();
      const nextScheduledAt = new Date(now + ONE_DAY_MS).toISOString();

      const [mostPlayedRaw, featuredRaw] = await Promise.all([
        fetchJsonWithTimeout<{
          response?: {
            ranks?: Array<{ rank?: number; appid?: number; peak_in_game?: number }>;
          };
        }>('https://api.steampowered.com/ISteamChartsService/GetMostPlayedGames/v1/'),
        fetchJsonWithTimeout<{
          specials?: {
            items?: Array<{
              id?: number;
              name?: string;
              discount_percent?: number;
              original_price?: number;
              final_price?: number;
              header_image?: string;
            }>;
          };
          top_sellers?: {
            items?: Array<{
              id?: number;
              name?: string;
              discount_percent?: number;
              original_price?: number;
              final_price?: number;
            }>;
          };
        }>('https://store.steampowered.com/api/featuredcategories/?cc=in&l=english'),
      ]);

      function hashDateSeed(dateKey: string): number {
        let h = 2166136261;
        for (let i = 0; i < dateKey.length; i++) {
          h ^= dateKey.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return Math.abs(h);
      }
      function rotateByDate<T>(items: T[], offsetMultiplier = 1): T[] {
        if (items.length <= 1) return items;
        const shift = hashDateSeed(`${syncDateKey}:${offsetMultiplier}`) % items.length;
        return [...items.slice(shift), ...items.slice(0, shift)];
      }

      const peakByAppId = new Map<string, number>();
      const mostPlayedPool: string[] = [];

      for (const r of mostPlayedRaw?.response?.ranks || []) {
        const id = r.appid ? String(r.appid) : '';
        if (!id || DAILY_BLOCK_APP_IDS.has(id)) continue;
        peakByAppId.set(id, Number(r.peak_in_game || 0));
        if (!mostPlayedPool.includes(id) && mostPlayedPool.length < 40) {
          mostPlayedPool.push(id);
        }
      }

      // Rotate the live Steam most-played pool every calendar day so spotlight games stay fresh
      const candidateIds: string[] = [];
      for (const id of rotateByDate(mostPlayedPool, 7)) {
        if (candidateIds.length < 18) candidateIds.push(id);
      }

      const rawSpecials = rotateByDate(featuredRaw?.specials?.items || [], 13);
      for (const sp of rawSpecials) {
        const id = sp.id ? String(sp.id) : '';
        if (!id || DAILY_BLOCK_APP_IDS.has(id) || !sp.name || !isCleanAaaTitle(sp.name)) continue;
        if (!candidateIds.includes(id) && candidateIds.length < 28) {
          candidateIds.push(id);
        }
      }

      const rawTopSellers = rotateByDate(featuredRaw?.top_sellers?.items || [], 29);
      for (const ts of rawTopSellers) {
        const id = ts.id ? String(ts.id) : '';
        if (!id || DAILY_BLOCK_APP_IDS.has(id) || !ts.name || !isCleanAaaTitle(ts.name)) continue;
        if (!candidateIds.includes(id) && candidateIds.length < 36) {
          candidateIds.push(id);
        }
      }

      const detailResults = await Promise.all(
        candidateIds.slice(0, 18).map(async (id) => {
          const raw = await fetchJsonWithTimeout<
            Record<
              string,
              {
                success?: boolean;
                data?: {
                  type?: string;
                  name?: string;
                  short_description?: string;
                  header_image?: string;
                  is_free?: boolean;
                  developers?: string[];
                  publishers?: string[];
                  genres?: Array<{ description?: string }>;
                  metacritic?: { score?: number };
                  recommendations?: { total?: number };
                  price_overview?: {
                    final_formatted?: string;
                    initial_formatted?: string;
                    discount_percent?: number;
                  };
                };
              }
            >
          >(`https://store.steampowered.com/api/appdetails?appids=${id}&cc=in&l=english`, 3500);
          const entry = raw?.[id];
          if (!entry?.success || !entry.data || entry.data.type !== 'game') return null;
          return { id, data: entry.data };
        })
      );

      const spotlightTrending: DailyHubTrendingItem[] = [];
      const discountRadar: DailyDiscountRadarItem[] = [];
      const radarAppIds = new Set<string>();

      for (const item of detailResults) {
        if (!item) continue;
        const { id, data } = item;
        const title = String(data.name || '').trim();
        if (!title || !isCleanAaaTitle(title)) continue;

        const recCount = Number(data.recommendations?.total || 0);
        const metacritic = Number(data.metacritic?.score || 0);
        const isKnownAaa = Boolean(CURATED_AAA_RADAR_META[id]) || recCount >= 8000 || metacritic >= 72 || (peakByAppId.get(id) || 0) >= 35000;
        if (!isKnownAaa) continue;

        const priceLabel = data.is_free
          ? 'Free'
          : data.price_overview?.final_formatted
            ? String(data.price_overview.final_formatted).replace(/\s+/g, '')
            : 'Store Price';
        const discountPercent = Number(data.price_overview?.discount_percent || 0);
        const genres = (data.genres || [])
          .map((g) => String(g.description || '').trim())
          .filter(Boolean)
          .slice(0, 3);

        spotlightTrending.push({
          steamAppId: id,
          title,
          heroUrl: safeAllowlistedThumbUrl(
            `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/library_hero.jpg`
          )!,
          portraitUrl: safeAllowlistedThumbUrl(
            `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/library_600x900.jpg`
          )!,
          headerUrl: safeAllowlistedThumbUrl(
            data.header_image ||
              `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg`
          )!,
          logoUrl: safeAllowlistedThumbUrl(
            `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/logo.png`
          )!,
          priceLabel,
          discountPercent,
          peakPlayers: peakByAppId.get(id) || 0,
          genres,
          shortDescription: String(data.short_description || title).replace(/<[^>]+>/g, '').slice(0, 180),
        });

        if (discountPercent > 0 && data.price_overview?.final_formatted && !radarAppIds.has(id)) {
          radarAppIds.add(id);
          discountRadar.push({
            steamAppId: id,
            title,
            salePrice: String(data.price_overview.final_formatted).replace(/\s+/g, ''),
            originalPrice: String(data.price_overview.initial_formatted || '').replace(/\s+/g, ''),
            discountPercent,
            headerUrl: safeAllowlistedThumbUrl(
              data.header_image ||
                `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg`
            )!,
            storeUrl: `https://store.steampowered.com/app/${id}/`,
            genres,
            source: 'steam-specials',
          });
        }
      }

      // Also scan our cached library Steam prices for genuine AAA discounts
      const radarSeedIds = Object.keys(CURATED_AAA_RADAR_META);
      const missingPriceIds = radarSeedIds.filter((id) => !steamPriceCache.has(`in:${id}`));
      if (missingPriceIds.length > 0) {
        await refreshSteamLibraryPrices(missingPriceIds, 'in');
      }

      for (const id of radarSeedIds) {
        if (radarAppIds.has(id)) continue;
        const priceInfo = steamPriceCache.get(`in:${id}`)?.data;
        if (!priceInfo || priceInfo.discountPercent <= 0) continue;
        const meta = CURATED_AAA_RADAR_META[id];
        radarAppIds.add(id);
        discountRadar.push({
          steamAppId: id,
          title: meta.title,
          salePrice: priceInfo.price,
          originalPrice: priceInfo.initialPrice,
          discountPercent: priceInfo.discountPercent,
          headerUrl: safeAllowlistedThumbUrl(
            `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg`
          )!,
          storeUrl: `https://store.steampowered.com/app/${id}/`,
          genres: meta.genres,
          source: 'catalog-radar',
        });
      }

      discountRadar.sort((a, b) => b.discountPercent - a.discountPercent || a.title.localeCompare(b.title));

      const payload: DailyHubPayload = {
        spotlightTrending: spotlightTrending.slice(0, 10),
        discountRadar: discountRadar.slice(0, 16),
        syncMeta: {
          lastUpdatedAt: new Date(now).toISOString(),
          nextScheduledAt,
          syncDateKey,
          autoDailyEnabled: true,
        },
      };

      const expiresAt = now + ONE_DAY_MS;
      cachedDailyHub = { expiresAt, data: payload };
      savePersistedDailyHubCache(payload, expiresAt);
      return payload;
    })().finally(() => {
      dailyHubInFlight = null;
    });

    return dailyHubInFlight;
  }

  cachedFeed = loadPersistedDailyCache();
  cachedDailyHub = loadPersistedDailyHubCache();
  // Kick off background sync on startup if today's daily snapshot is missing or stale
  if (!cachedFeed || cachedFeed.data.syncMeta.syncDateKey !== getTodayKey()) {
    void runDailySync();
  }
  if (!cachedDailyHub || cachedDailyHub.data.syncMeta.syncDateKey !== getTodayKey()) {
    void syncDailyHub();
  }
  // Hourly check triggers automatic daily sync whenever 24h elapsed or a new day started
  setInterval(() => {
    const now = Date.now();
    if (!cachedFeed || cachedFeed.expiresAt <= now || cachedFeed.data.syncMeta.syncDateKey !== getTodayKey()) {
      void runDailySync();
    }
    if (!cachedDailyHub || cachedDailyHub.expiresAt <= now || cachedDailyHub.data.syncMeta.syncDateKey !== getTodayKey()) {
      void syncDailyHub();
    }
  }, 60 * 60 * 1000).unref();

  app.get('/api/daily-hub', async (req: Request, res: Response) => {
    const now = Date.now();
    const forceRefresh = req.query.refresh === '1';
    const { cc } = parseCurrencyParam(req.query.currency, req.query.cc);
    const isTodayValid =
      cachedDailyHub &&
      cachedDailyHub.expiresAt > now &&
      cachedDailyHub.data.syncMeta.syncDateKey === getTodayKey();

    let basePayload: DailyHubPayload;
    if (forceRefresh && now - lastManualDailyHubMs > 30_000) {
      lastManualDailyHubMs = now;
      basePayload = await syncDailyHub();
    } else if (isTodayValid && cachedDailyHub) {
      basePayload = cachedDailyHub.data;
    } else {
      basePayload = await syncDailyHub();
    }

    if (cc === 'in') {
      res.json(basePayload);
      return;
    }

    // Re-price trending & radar items for requested regional Steam currency (USD/EUR)
    const hubIds = Array.from(
      new Set([
        ...basePayload.spotlightTrending.map((t) => t.steamAppId),
        ...basePayload.discountRadar.map((d) => d.steamAppId),
      ])
    );
    const uncachedIds = hubIds.filter((id) => !steamPriceCache.has(`${cc}:${id}`));
    if (uncachedIds.length > 0) {
      await refreshSteamLibraryPrices(uncachedIds, cc);
    }

    res.json({
      ...basePayload,
      spotlightTrending: basePayload.spotlightTrending.map((item) => {
        const localized = steamPriceCache.get(`${cc}:${item.steamAppId}`)?.data;
        return localized
          ? {
              ...item,
              priceLabel: localized.price,
              discountPercent: localized.discountPercent,
            }
          : item;
      }),
      discountRadar: basePayload.discountRadar.map((deal) => {
        const localized = steamPriceCache.get(`${cc}:${deal.steamAppId}`)?.data;
        return localized
          ? {
              ...deal,
              salePrice: localized.price,
              originalPrice: localized.initialPrice || deal.originalPrice,
              discountPercent: localized.discountPercent || deal.discountPercent,
            }
          : deal;
      }),
    });
  });

  app.get('/api/gaming-feed', async (req: Request, res: Response) => {
    const now = Date.now();
    const forceRefresh = req.query.refresh === '1';
    const isTodayValid =
      cachedFeed &&
      cachedFeed.expiresAt > now &&
      cachedFeed.data.syncMeta.syncDateKey === getTodayKey();

    if (forceRefresh && now - lastManualSyncMs > 30_000) {
      lastManualSyncMs = now;
      const fresh = await runDailySync();
      res.json(fresh);
      return;
    }

    if (isTodayValid && cachedFeed) {
      res.json(cachedFeed.data);
      return;
    }

    const payload = await runDailySync();
    res.json(payload);
  });

  // Rig-Matched YouTube Benchmark Search (cached 1h)
  interface YouTubeBenchmarkResult {
    videoId: string;
    title: string;
    channel: string;
    durationText: string;
    viewCountText: string;
    embedUrl: string;
  }
  const youtubeBenchmarkCache = new Map<
    string,
    { expiresAt: number; data: { query: string; searchUrl: string; results: YouTubeBenchmarkResult[] } }
  >();

  app.get('/api/youtube-benchmarks', async (req: Request, res: Response) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 140) : '';
    if (rawQ.length < 2) {
      res.status(400).json({ error: 'Search query too short.' });
      return;
    }

    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(rawQ)}`;
    const now = Date.now();
    const cached = youtubeBenchmarkCache.get(rawQ.toLowerCase());
    if (cached && cached.expiresAt > now) {
      res.json(cached.data);
      return;
    }

    const html = await fetchTextWithTimeout(`${searchUrl}&sp=EgIQAQ%253D%253D`, 6500);
    const results: YouTubeBenchmarkResult[] = [];
    if (html) {
      const seen = new Set<string>();
      const rendererMatches = html.matchAll(
        /"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})"[\s\S]{0,1600}?"title":\{"runs":\[\{"text":"([^"\\]*(?:\\.[^"\\]*)*)"/g
      );
      for (const m of rendererMatches) {
        const videoId = m[1];
        if (!videoId || seen.has(videoId)) continue;
        seen.add(videoId);
        const title = decodeHtmlEntities(m[2].replace(/\\"/g, '"').replace(/\\u0026/g, '&')).slice(0, 110);
        const slice = html.slice(m.index || 0, (m.index || 0) + 2800);
        const chanMatch = slice.match(/"ownerText":\{"runs":\[\{"text":"([^"]+)"/);
        const lenMatch = slice.match(/"lengthText":\{[^}]*"simpleText":"([^"]+)"/);
        const viewMatch = slice.match(/"shortViewCountText":\{[^}]*"simpleText":"([^"]+)"/);
        results.push({
          videoId,
          title,
          channel: chanMatch ? chanMatch[1].slice(0, 50) : 'PC Benchmark',
          durationText: lenMatch ? lenMatch[1] : '',
          viewCountText: viewMatch ? viewMatch[1] : '',
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
        });
        if (results.length >= 4) break;
      }
    }

    const payload = { query: rawQ, searchUrl, results };
    youtubeBenchmarkCache.set(rawQ.toLowerCase(), {
      expiresAt: now + 60 * 60 * 1000,
      data: payload,
    });
    res.json(payload);
  });

  // Zero-Login Real-Time Squad Voting Rooms Fallback
  interface ServerSquadVoteRoom {
    roomId: string;
    title: string;
    creatorName: string;
    gameIds: string[];
    createdAtMs: number;
    votes: Record<string, { voterName: string; yesGameIds: string[]; noGameIds: string[]; updatedAtMs: number }>;
  }
  const SQUAD_ROOMS_PATH = path.join(CACHE_DIR, 'squad-rooms.json');

  function loadSquadRooms(): Record<string, ServerSquadVoteRoom> {
    if (!fs.existsSync(SQUAD_ROOMS_PATH)) return {};
    try {
      const parsed = JSON.parse(fs.readFileSync(SQUAD_ROOMS_PATH, 'utf-8')) as Record<string, ServerSquadVoteRoom>;
      const cutoff = Date.now() - 48 * 60 * 60 * 1000;
      const pruned: Record<string, ServerSquadVoteRoom> = {};
      for (const [k, v] of Object.entries(parsed || {})) {
        if (v && v.createdAtMs > cutoff) pruned[k] = v;
      }
      return pruned;
    } catch {
      return {};
    }
  }

  function saveSquadRooms(rooms: Record<string, ServerSquadVoteRoom>): void {
    try {
      const entries = Object.entries(rooms).slice(-120);
      fs.writeFileSync(SQUAD_ROOMS_PATH, JSON.stringify(Object.fromEntries(entries), null, 2), 'utf-8');
    } catch {
      // Ignore write failures
    }
  }

  app.post('/api/squad-rooms', mutationRateLimit, (req: Request, res: Response) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : 'Squad Night Vote';
    const creatorName = typeof req.body?.creatorName === 'string' ? req.body.creatorName.trim().slice(0, 48) : 'Host';
    const gameIds = Array.isArray(req.body?.gameIds)
      ? req.body.gameIds.filter((x: unknown): x is string => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(x)).slice(0, 5)
      : [];
    const customRoomId =
      typeof req.body?.roomId === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(req.body.roomId)
        ? req.body.roomId
        : `room-${crypto.randomBytes(4).toString('hex')}`;

    if (gameIds.length === 0) {
      res.status(400).json({ error: 'Select 1 to 5 games for the voting room.' });
      return;
    }

    const rooms = loadSquadRooms();
    const room: ServerSquadVoteRoom = {
      roomId: customRoomId,
      title: title || 'Squad Night Vote',
      creatorName: creatorName || 'Host',
      gameIds,
      createdAtMs: Date.now(),
      votes: {},
    };
    rooms[customRoomId] = room;
    saveSquadRooms(rooms);
    res.status(201).json(room);
  });

  app.get('/api/squad-rooms/:roomId', (req: Request, res: Response) => {
    const roomId = String(req.params.roomId || '').trim();
    const rooms = loadSquadRooms();
    const room = rooms[roomId];
    if (!room) {
      res.status(404).json({ error: 'Voting room expired or not found.' });
      return;
    }
    res.json(room);
  });

  app.post('/api/squad-rooms/:roomId/vote', mutationRateLimit, (req: Request, res: Response) => {
    const roomId = String(req.params.roomId || '').trim();
    const rooms = loadSquadRooms();
    const room = rooms[roomId];
    if (!room) {
      res.status(404).json({ error: 'Voting room expired or not found.' });
      return;
    }
    const voterKey =
      typeof req.body?.voterKey === 'string' && /^[a-zA-Z0-9_-]{2,64}$/.test(req.body.voterKey)
        ? req.body.voterKey
        : `guest-${crypto.randomBytes(3).toString('hex')}`;
    const voterName = typeof req.body?.voterName === 'string' ? req.body.voterName.trim().slice(0, 48) || 'Player' : 'Player';
    const yesGameIds = Array.isArray(req.body?.yesGameIds)
      ? req.body.yesGameIds.filter((x: unknown): x is string => typeof x === 'string' && room.gameIds.includes(x)).slice(0, 5)
      : [];
    const noGameIds = Array.isArray(req.body?.noGameIds)
      ? req.body.noGameIds.filter((x: unknown): x is string => typeof x === 'string' && room.gameIds.includes(x) && !yesGameIds.includes(x)).slice(0, 5)
      : [];

    room.votes[voterKey] = {
      voterName,
      yesGameIds,
      noGameIds,
      updatedAtMs: Date.now(),
    };
    saveSquadRooms(rooms);
    res.json(room);
  });

  // Discord Webhook & Deal Alerts (Strict Discord Webhook Domain Allowlist)
  const DISCORD_WEBHOOK_RX =
    /^https:\/\/(?:discord\.com|discordapp\.com|ptb\.discord\.com|canary\.discord\.com)\/api\/webhooks\/[0-9]{10,25}\/[a-zA-Z0-9_-]{20,120}$/;

  app.post('/api/alerts/test-webhook', mutationRateLimit, async (req: Request, res: Response) => {
    const webhookUrl = typeof req.body?.webhookUrl === 'string' ? req.body.webhookUrl.trim() : '';
    if (!DISCORD_WEBHOOK_RX.test(webhookUrl)) {
      res.status(400).json({
        error: 'Enter a valid Discord Webhook URL (https://discord.com/api/webhooks/...).',
      });
      return;
    }

    const watchTitle = typeof req.body?.watchTitle === 'string' ? req.body.watchTitle.trim().slice(0, 80) : '';
    const targetPrice = typeof req.body?.targetPrice === 'string' ? req.body.targetPrice.trim().slice(0, 24) : '';
    const includeFreebies = req.body?.includeFreebies !== false;

    const feed = cachedFeed?.data || (await runDailySync().catch(() => null));
    const freebies = (feed?.freeItems || []).filter((f) => f.status === 'Free Now').slice(0, 3);
    const topDeals = (feed?.deals || []).slice(0, 3);

    const fields: Array<{ name: string; value: string; inline?: boolean }> = [];
    if (watchTitle) {
      fields.push({
        name: 'Active Price Watch',
        value: `Tracking **${watchTitle}**${targetPrice ? ` below **${targetPrice}**` : ''}`,
      });
    }
    if (includeFreebies && freebies.length > 0) {
      fields.push({
        name: '100% Free PC Giveaways Right Now',
        value: freebies.map((f) => `• **${f.title}** (${f.store}) — [Claim](${f.url})`).join('\n'),
      });
    }
    if (topDeals.length > 0) {
      fields.push({
        name: 'Live Deep Discounts',
        value: topDeals
          .map(
            (d) =>
              `• **${d.title}** — ${d.salePrice} (-${d.savingsPercent}%${d.isHistoricalLow ? ' ★ Historical Low' : ''})`
          )
          .join('\n'),
      });
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(webhookUrl, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: "GAMER's PARADISE Deals Bot",
          embeds: [
            {
              title: "GAMER's PARADISE — Live PC Deal & Freebie Alert",
              description: 'Connected successfully! Live Steam & Epic Games Store pricing radar is synced.',
              color: 8142573,
              fields,
              footer: { text: "GAMER's PARADISE · Windows 64-Bit Gaming Hub" },
              timestamp: new Date().toISOString(),
            },
          ],
        }),
      });
      clearTimeout(timer);

      if (!response.ok) {
        res.status(502).json({
          error: `Discord returned status ${response.status}. Check that the webhook still exists.`,
        });
        return;
      }
      res.json({ sent: true, message: 'Live deal digest sent to your Discord channel!' });
    } catch {
      res.status(502).json({ error: 'Could not reach Discord webhook endpoint.' });
    }
  });

  // Exact catalog index for dynamic OpenGraph Discord/WhatsApp link previews
  interface OgGameMeta {
    id: string;
    title: string;
    steamAppId: string;
    price: string;
    review: string;
  }

  function extractBalancedObjectAroundId(src: string, idPos: number): string {
    let start = idPos;
    while (start > 0 && src[start] !== '{') start--;
    if (src[start] !== '{') return '';
    let depth = 0;
    let quote: string | null = null;
    const maxEnd = Math.min(src.length, start + 6000);
    for (let i = start; i < maxEnd; i++) {
      const ch = src[i];
      if (quote) {
        if (ch === '\\') {
          i++;
          continue;
        }
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch;
        continue;
      }
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) return src.slice(start, i + 1);
      }
    }
    return src.slice(start, maxEnd);
  }

  function decodeJsQuotedString(raw: string): string {
    return raw.replace(/\\(['"\\])/g, '$1');
  }

  function parseJsonSeedFile(filePath: string): Array<{
    id?: string;
    title?: string;
    steamAppId?: string;
    price?: string;
    reviewFallback?: string;
  }> {
    if (!fs.existsSync(filePath)) return [];
    try {
      const src = fs.readFileSync(filePath, 'utf-8');
      const eqIdx = src.indexOf('= {');
      if (eqIdx === -1) return [];
      const rawJson = src.slice(eqIdx + 2).trim().replace(/;\s*$/, '');
      const parsed = JSON.parse(rawJson) as Record<
        string,
        Array<{
          id?: string;
          title?: string;
          steamAppId?: string;
          price?: string;
          reviewFallback?: string;
        }>
      >;
      return Object.values(parsed).flat();
    } catch {
      return [];
    }
  }

  function buildStaticOgCatalogIndex(): {
    byId: Map<string, OgGameMeta>;
    byLowerId: Map<string, OgGameMeta>;
    byAppId: Map<string, OgGameMeta>;
  } {
    const byId = new Map<string, OgGameMeta>();
    const byLowerId = new Map<string, OgGameMeta>();
    const byAppId = new Map<string, OgGameMeta>();

    const registerMeta = (meta: OgGameMeta) => {
      if (!meta.id || !meta.title || byId.has(meta.id)) return;
      byId.set(meta.id, meta);
      byLowerId.set(meta.id.toLowerCase(), meta);
      if (meta.steamAppId && !byAppId.has(meta.steamAppId)) {
        byAppId.set(meta.steamAppId, meta);
      }
    };

    const studioPath = path.resolve(process.cwd(), 'src/data/studioGames.ts');
    if (fs.existsSync(studioPath)) {
      try {
        const src = fs.readFileSync(studioPath, 'utf-8');
        const idMatches = src.matchAll(/\bid:\s*['"]([a-zA-Z0-9_-]{2,80})['"]/g);
        for (const m of idMatches) {
          const id = m[1];
          if (byId.has(id)) continue;
          const block = extractBalancedObjectAroundId(src, m.index || 0);
          if (!block) continue;
          const titleM = block.match(/\btitle:\s*(?:'((?:[^'\\]|\\.)+)'|"((?:[^"\\]|\\.)+)")/);
          if (!titleM) continue;
          const title = decodeJsQuotedString(titleM[1] || titleM[2] || '');
          const appM = block.match(/\bsteamAppId:\s*['"]([0-9]{2,12})['"]/);
          const priceM = block.match(/\bprice:\s*(?:'([^']+)'|"([^"]+)")/);
          const revM = block.match(/\breviewFallback:\s*(?:'((?:[^'\\]|\\.)+)'|"((?:[^"\\]|\\.)+)")/);
          registerMeta({
            id,
            title,
            steamAppId: appM ? appM[1] : '',
            price: priceM ? priceM[1] || priceM[2] : 'Store Price',
            review: revM ? decodeJsQuotedString(revM[1] || revM[2] || '') : 'PC Verified',
          });
        }
      } catch {
        // Best-effort catalog indexing
      }
    }

    for (const fname of ['extraStudioGames.ts', 'megaCatalogExpansion.ts']) {
      const seedPath = path.resolve(process.cwd(), 'src/data', fname);
      for (const item of parseJsonSeedFile(seedPath)) {
        if (!item?.id || !item?.title) continue;
        registerMeta({
          id: item.id,
          title: item.title,
          steamAppId: item.steamAppId || '',
          price: item.price || 'Store Price',
          review: item.reviewFallback || 'PC Verified',
        });
      }
    }

    return { byId, byLowerId, byAppId };
  }

  const staticOgIndex = buildStaticOgCatalogIndex();

  function lookupOgGame(idOrAppId: string): OgGameMeta | null {
    const trimmed = idOrAppId.trim();
    if (!trimmed) return null;
    const lower = trimmed.toLowerCase();
    const staticHit =
      staticOgIndex.byId.get(trimmed) ||
      staticOgIndex.byLowerId.get(lower) ||
      staticOgIndex.byAppId.get(trimmed);
    if (staticHit) return staticHit;

    const discovered = loadDiscoveredGames().find(
      (g) => g.id === trimmed || g.id.toLowerCase() === lower || g.steamAppId === trimmed
    );
    if (!discovered) return null;
    return {
      id: discovered.id,
      title: discovered.title,
      steamAppId: discovered.steamAppId,
      price: discovered.price,
      review: discovered.reviewFallback,
    };
  }

  function escapeHtmlAttr(val: string): string {
    return val
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function injectDynamicOgMeta(html: string, req: Request): string {
    const gameId = typeof req.query.game === 'string' ? req.query.game.trim() : '';
    const embedMode = typeof req.query.embed === 'string' ? req.query.embed.trim() : '';
    const compareRaw = typeof req.query.compare === 'string' ? req.query.compare.trim() : '';
    const wheelRaw = typeof req.query.wheel === 'string' ? req.query.wheel.trim() : '';
    const wingetRaw = typeof req.query.winget === 'string' ? req.query.winget.trim() : '';
    if (!gameId && !compareRaw && !wheelRaw && !wingetRaw) return html;

    let title = "GAMER's PARADISE — Windows 64-Bit Gaming Hub";
    let desc = 'Live PC game benchmarks, FPS cheatsheets, historical lows, and Windows 64-bit utilities.';
    let image = '';

    if (gameId) {
      const found = lookupOgGame(gameId);
      if (found) {
        const steamId = found.steamAppId;
        const cachedPrice = steamId ? steamPriceCache.get(`in:${steamId}`)?.data : null;
        const histLow = steamId ? historicalLowCache.get(steamId)?.data : null;
        const livePrice = cachedPrice?.price || found.price;
        const disc = cachedPrice?.discountPercent ? ` (-${cachedPrice.discountPercent}%)` : '';
        const lowStr =
          histLow?.cheapestPriceEverUsd !== null && histLow?.cheapestPriceEverUsd !== undefined
            ? ` · Hist. Low ~$${histLow.cheapestPriceEverUsd.toFixed(2)}`
            : '';
        if (embedMode === 'canirunit') {
          title = `Can My PC Run ${found.title}? — GAMER's PARADISE Widget`;
          desc = `Interactive PC hardware & GPU/CPU compatibility checker for ${found.title} (${found.review}).`;
        } else if (embedMode === 'fps') {
          title = `${found.title} Best FPS Settings Cheatsheet — GAMER's PARADISE`;
          desc = `Recommended PC settings & DLSS/FSR/XeSS upscaler cheatsheet for ${found.title}.`;
        } else {
          title = `${found.title} — ${livePrice}${disc} · GAMER's PARADISE`;
          desc = `${found.review} · Price: ${livePrice}${disc}${lowStr}. Check FPS on your PC rig, historical lows & mods.`;
        }
        if (steamId) {
          image = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamId}/header.jpg`;
        }
      }
    } else if (compareRaw) {
      const ids = compareRaw.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 4);
      const metas = ids.map((id) => lookupOgGame(id));
      const titles = metas.map((m, idx) => m?.title || ids[idx]).filter(Boolean);
      if (titles.length > 0) {
        title = `Compare: ${titles.join(' vs ')} — GAMER's PARADISE`;
        desc = `Side-by-side PC comparison (${titles.length} games): live prices, historical lows, install size, playtime & FPS estimates.`;
        const firstAppId = metas.find((m) => m?.steamAppId)?.steamAppId;
        if (firstAppId) {
          image = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${firstAppId}/header.jpg`;
        }
      }
    } else if (wheelRaw) {
      title = `Spin-the-Wheel Game Pool — GAMER's PARADISE`;
      desc = `Open this custom Discovery Lab Spin-the-Wheel filter pool to pick what PC game to play tonight.`;
    } else if (wingetRaw) {
      const count = wingetRaw.split(',').filter(Boolean).length;
      title = `Windows 64-Bit Gaming Setup Kit (${count} apps) — GAMER's PARADISE`;
      desc = `One-click winget PowerShell setup script for ${count} essential Windows 64-bit gaming utilities.`;
    }

    const safeTitle = escapeHtmlAttr(title);
    const safeDesc = escapeHtmlAttr(desc);
    const stripped = html
      .replace(/<title>[^<]*<\/title>/i, `<title>${safeTitle}</title>`)
      .replace(/<meta\b[^>]*\bname=["']?description["']?[^>]*>/gi, '')
      .replace(/<meta\b[^>]*\bproperty=["']?og:title["']?[^>]*>/gi, '')
      .replace(/<meta\b[^>]*\bproperty=["']?og:description["']?[^>]*>/gi, '')
      .replace(/<meta\b[^>]*\bproperty=["']?og:image["']?[^>]*>/gi, '')
      .replace(/<meta\b[^>]*\bname=["']?twitter:title["']?[^>]*>/gi, '')
      .replace(/<meta\b[^>]*\bname=["']?twitter:description["']?[^>]*>/gi, '')
      .replace(/<meta\b[^>]*\bname=["']?twitter:image["']?[^>]*>/gi, '');

    const extraTags = [
      `<meta name="description" content="${safeDesc}" />`,
      `<meta property="og:title" content="${safeTitle}" />`,
      `<meta property="og:description" content="${safeDesc}" />`,
      `<meta name="twitter:title" content="${safeTitle}" />`,
      `<meta name="twitter:description" content="${safeDesc}" />`,
      ...(image
        ? [
            `<meta property="og:image" content="${escapeHtmlAttr(image)}" />`,
            `<meta name="twitter:image" content="${escapeHtmlAttr(image)}" />`,
          ]
        : []),
    ].join('\n    ');

    return stripped.replace(/<\/head>/i, `    ${extraTags}\n  </head>`);
  }

  // API / Upload error handler (always returns JSON rather than HTML)
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      const limitMsg =
        req.path === '/api/upload-cover'
          ? 'Cover image exceeds 5 MB upload limit.'
          : 'File exceeds 512 MB upload limit.';
      res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? limitMsg : err.message });
      return;
    }
    if (req.path.startsWith('/api/') && typeof err === 'object' && err !== null) {
      const typed = err as { status?: number; statusCode?: number; type?: string; message?: string };
      const status = typed.status || typed.statusCode || 500;
      if (typed.type === 'entity.too.large' || status === 413) {
        res.status(413).json({ error: 'Upload request chunk exceeded size limit.' });
        return;
      }
      if (status >= 400 && status < 500) {
        res.status(status).json({ error: typed.message || 'Invalid request payload.' });
        return;
      }
    }
    next(err);
  });

  const httpServer = http.createServer(app);

  // Vite middleware in development, static dist serving in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.get('/', async (req, res, next) => {
      if (!req.query.game && !req.query.compare && !req.query.wheel && !req.query.winget) {
        next();
        return;
      }
      try {
        const rawHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(injectDynamicOgMeta(transformed, req));
      } catch (e) {
        next(e);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      const indexHtmlPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtmlPath)) {
        const html = fs.readFileSync(indexHtmlPath, 'utf-8');
        res.status(200).set({ 'Content-Type': 'text/html' }).end(injectDynamicOgMeta(html, req));
      } else {
        res.status(404).end();
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`GAMER's PARADISE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
