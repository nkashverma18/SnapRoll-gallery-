import { FolderItem, PhotoItem } from '../types/gallery';
import { formatBytes } from './storageService';

const HANDLE_DB_NAME = 'snap_gallery_fs_handles';
const HANDLE_STORE = 'handles';
const HANDLE_KEY = 'primary_photo_dir';
const ACCESS_GRANTED_KEY = 'snap_gallery_access_granted_v1';

const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'avif',
  'bmp',
  'heic',
  'heif',
]);

interface FsPermissionDescriptor {
  mode?: 'read' | 'readwrite';
}

interface FsHandleBase {
  kind: 'file' | 'directory';
  name: string;
  queryPermission?: (descriptor?: FsPermissionDescriptor) => Promise<PermissionState>;
  requestPermission?: (descriptor?: FsPermissionDescriptor) => Promise<PermissionState>;
}

interface FsFileHandle extends FsHandleBase {
  kind: 'file';
  getFile: () => Promise<File>;
}

export interface FsDirectoryHandle extends FsHandleBase {
  kind: 'directory';
  values: () => AsyncIterable<FsHandleBase>;
}

declare global {
  interface Window {
    showDirectoryPicker?: (options?: {
      id?: string;
      mode?: 'read' | 'readwrite';
      startIn?: string;
    }) => Promise<FsDirectoryHandle>;
  }
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

export function loadAccessGranted(): boolean {
  try {
    return window.localStorage.getItem(ACCESS_GRANTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveAccessGranted(granted: boolean): void {
  try {
    if (granted) window.localStorage.setItem(ACCESS_GRANTED_KEY, '1');
    else window.localStorage.removeItem(ACCESS_GRANTED_KEY);
  } catch {
    // Ignore storage errors
  }
}

function openHandleDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(HANDLE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HANDLE_STORE)) {
        db.createObjectStore(HANDLE_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDirectoryHandle(handle: FsDirectoryHandle): Promise<void> {
  try {
    const db = await openHandleDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HANDLE_STORE, 'readwrite');
      tx.objectStore(HANDLE_STORE).put(handle, HANDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function loadSavedDirectoryHandle(): Promise<FsDirectoryHandle | null> {
  try {
    const db = await openHandleDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(HANDLE_STORE, 'readonly');
      const req = tx.objectStore(HANDLE_STORE).get(HANDLE_KEY);
      req.onsuccess = () => resolve((req.result as FsDirectoryHandle) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function clearSavedDirectoryHandle(): Promise<void> {
  saveAccessGranted(false);
  try {
    const db = await openHandleDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HANDLE_STORE, 'readwrite');
      tx.objectStore(HANDLE_STORE).delete(HANDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function checkHandlePermission(
  handle: FsDirectoryHandle
): Promise<PermissionState> {
  if (!handle.queryPermission) return 'prompt';
  try {
    return await handle.queryPermission({ mode: 'read' });
  } catch {
    return 'prompt';
  }
}

export async function requestHandlePermission(
  handle: FsDirectoryHandle
): Promise<PermissionState> {
  if (!handle.requestPermission) return 'granted';
  try {
    return await handle.requestPermission({ mode: 'read' });
  } catch {
    return 'denied';
  }
}

function isImageFileName(name: string, mime?: string): boolean {
  if (mime && mime.startsWith('image/')) return true;
  const dot = name.lastIndexOf('.');
  if (dot === -1) return false;
  return IMAGE_EXTENSIONS.has(name.slice(dot + 1).toLowerCase());
}

function slugifyFolder(name: string): string {
  return (
    'dir-' +
    (name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'album')
  );
}

function createPhotoFromFile(
  file: File,
  folderId: string,
  folderLabel: string,
  objectUrls: string[]
): PhotoItem {
  const url = URL.createObjectURL(file);
  objectUrls.push(url);

  const date = new Date(file.lastModified || Date.now());
  const dateLabel = date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });

  const cleanTitle =
    file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Photo';

  return {
    id: `fs-${folderId}-${file.name}-${file.lastModified}-${file.size}`,
    title: cleanTitle,
    folderId,
    src: url,
    aspectRatio: '1/1',
    capturedAt: dateLabel,
    location: folderLabel,
    favorite: false,
    isLocalUpload: true,
    exif: {
      camera: 'Device Photo',
      lens: file.type.replace('image/', '').toUpperCase() || 'IMAGE',
      aperture: '—',
      shutter: '—',
      iso: '—',
      dimensions: 'Original',
      sizeLabel: formatBytes(file.size),
    },
  };
}

export interface ProgressiveScanBatch {
  photos: PhotoItem[];
  folders: FolderItem[];
  folderName: string;
  done: boolean;
}

const yieldFrame = () =>
  new Promise<void>((resolve) => {
    if (typeof window !== 'undefined' && 'requestAnimationFrame' in window) {
      window.requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });

/**
 * Progressively discovers images inside a granted directory handle and yields
 * batches immediately so the UI renders smoothly without blocking or lagging,
 * even on large photo libraries.
 */
export async function scanDirectoryHandleProgressive(
  rootHandle: FsDirectoryHandle,
  onBatch: (batch: ProgressiveScanBatch) => void,
  objectUrlsSink: string[],
  options?: { maxImages?: number; batchSize?: number; signal?: AbortSignal }
): Promise<void> {
  const maxImages = options?.maxImages ?? 600;
  const batchSize = options?.batchSize ?? 18;
  const signal = options?.signal;

  const folderName = rootHandle.name || 'Photos';
  const folderMap = new Map<string, FolderItem>();
  const batchPhotos: PhotoItem[] = [];
  let totalLoaded = 0;

  const flush = (done: boolean) => {
    const items = batchPhotos.splice(0, batchPhotos.length);
    onBatch({
      photos: items,
      folders: Array.from(folderMap.values()),
      folderName,
      done,
    });
  };

  const walk = async (dir: FsDirectoryHandle, currentName: string, depth: number) => {
    if (signal?.aborted || totalLoaded >= maxImages || depth > 5) return;
    const folderId = slugifyFolder(currentName);

    for await (const entry of dir.values()) {
      if (signal?.aborted || totalLoaded >= maxImages) return;

      if (entry.kind === 'directory') {
        await walk(entry as FsDirectoryHandle, entry.name, depth + 1);
      } else if (entry.kind === 'file' && isImageFileName(entry.name)) {
        try {
          const file = await (entry as FsFileHandle).getFile();
          if (!isImageFileName(file.name, file.type)) continue;

          if (!folderMap.has(folderId)) {
            folderMap.set(folderId, {
              id: folderId,
              name: currentName,
              description: currentName,
              createdAt: new Date().toISOString().slice(0, 10),
            });
          }

          batchPhotos.push(createPhotoFromFile(file, folderId, currentName, objectUrlsSink));
          totalLoaded += 1;

          if (batchPhotos.length >= batchSize) {
            flush(false);
            await yieldFrame();
          }
        } catch {
          // Skip unreadable individual files cleanly
        }
      }
    }
  };

  await walk(rootHandle, folderName, 0);
  if (!signal?.aborted) {
    flush(true);
  }
}

/**
 * Progressive, non-blocking reader for browsers falling back to webkitdirectory.
 * Yields small batches across animation frames so large libraries never freeze the UI.
 */
export async function readWebkitDirectoryProgressive(
  fileList: FileList | File[],
  onBatch: (batch: ProgressiveScanBatch) => void,
  objectUrlsSink: string[],
  options?: { maxImages?: number; batchSize?: number; signal?: AbortSignal }
): Promise<void> {
  const maxImages = options?.maxImages ?? 600;
  const batchSize = options?.batchSize ?? 18;
  const signal = options?.signal;

  const files = Array.from(fileList)
    .filter((f) => isImageFileName(f.name, f.type))
    .slice(0, maxImages);

  const folderMap = new Map<string, FolderItem>();
  let rootName = 'Photos';
  const batchPhotos: PhotoItem[] = [];

  for (let i = 0; i < files.length; i++) {
    if (signal?.aborted) return;
    const file = files[i];
    const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
    const segments = relPath.split('/').filter(Boolean);
    if (segments.length > 0 && rootName === 'Photos') {
      rootName = segments[0];
    }
    const subFolderName =
      segments.length >= 2 ? segments[segments.length - 2] : rootName;
    const folderId = slugifyFolder(subFolderName);

    if (!folderMap.has(folderId)) {
      folderMap.set(folderId, {
        id: folderId,
        name: subFolderName,
        description: subFolderName,
        createdAt: new Date().toISOString().slice(0, 10),
      });
    }

    batchPhotos.push(createPhotoFromFile(file, folderId, subFolderName, objectUrlsSink));

    if (batchPhotos.length >= batchSize) {
      onBatch({
        photos: batchPhotos.splice(0, batchPhotos.length),
        folders: Array.from(folderMap.values()),
        folderName: rootName,
        done: false,
      });
      await yieldFrame();
    }
  }

  onBatch({
    photos: batchPhotos,
    folders: Array.from(folderMap.values()),
    folderName: rootName,
    done: true,
  });
}

export function revokeObjectUrls(urls: string[]): void {
  for (const url of urls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore
    }
  }
}
