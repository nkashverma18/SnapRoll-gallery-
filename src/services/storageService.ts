import { AnimationSettings, FolderItem, PhotoItem, ThemeMode, ViewMode } from '../types/gallery';
import alpineDawnImg from '../assets/images/gallery_alpine_dawn_1797874441613.jpg';
import brutalistLightImg from '../assets/images/gallery_brutalist_light_1797874441721.jpg';
import kyotoRainImg from '../assets/images/gallery_kyoto_rain_1797874441561.jpg';
import desertDunesImg from '../assets/images/gallery_desert_dunes_1797874442596.jpg';
import glassBotanicalImg from '../assets/images/gallery_glass_botanical_1797874442301.jpg';
import oceanHorizonImg from '../assets/images/gallery_ocean_horizon_1797874442654.jpg';

const STORAGE_KEYS = {
  settings: 'snap_gallery_animation_settings_v1',
  viewMode: 'snap_gallery_view_mode_v1',
  gridColumns: 'snap_gallery_grid_columns_v1',
  theme: 'snap_gallery_theme_v1',
  folders: 'snap_gallery_folders_v1',
  metaOverrides: 'snap_gallery_meta_overrides_v1',
  deletedSeedIds: 'snap_gallery_deleted_seeds_v1',
  customOrder: 'snap_gallery_custom_order_v1',
} as const;

const IDB_NAME = 'snap_gallery_local_media';
const IDB_STORE = 'photos';
const IDB_VERSION = 1;

export const DEFAULT_ANIMATION_SETTINGS: AnimationSettings = {
  masterEnabled: true,
  liquidGlassEnabled: true,
  magneticBackgroundEnabled: true,
  magneticButtonsEnabled: true,
  springDragEnabled: true,
  circularOrbitEnabled: true,
  intensity: 80,
  lowPerformanceMode: false,
  respectSystemReducedMotion: true,
};

export const SYSTEM_FOLDERS: FolderItem[] = [
  {
    id: 'all',
    name: 'All Photos',
    description: 'Complete local library',
    isSystem: true,
    createdAt: '2026-01-01',
  },
  {
    id: 'favorites',
    name: 'Favorites',
    description: 'Starred photographs',
    isSystem: true,
    createdAt: '2026-01-01',
  },
];

export const DEFAULT_USER_FOLDERS: FolderItem[] = [
  {
    id: 'landscapes',
    name: 'Landscapes',
    description: 'Peaks, dunes, and open horizons',
    createdAt: '2026-02-14',
  },
  {
    id: 'architecture',
    name: 'Architecture',
    description: 'Light, concrete, and urban geometry',
    createdAt: '2026-03-02',
  },
  {
    id: 'evenings',
    name: 'Evenings',
    description: 'Blue hour streets and quiet reflections',
    createdAt: '2026-03-19',
  },
  {
    id: 'botanical',
    name: 'Botanical',
    description: 'Macro flora and conservatory studies',
    createdAt: '2026-04-08',
  },
];

export const SEED_PHOTOS: PhotoItem[] = [
  {
    id: 'seed-alpine-dawn',
    title: 'Alpine Dawn Reflection',
    folderId: 'landscapes',
    src: alpineDawnImg,
    aspectRatio: '3/4',
    capturedAt: 'Oct 18, 2026',
    location: 'Engadin Valley',
    favorite: true,
    exif: {
      camera: 'Hasselblad X2D 100C',
      lens: '38mm f/2.5V',
      aperture: 'f/8',
      shutter: '1/125s',
      iso: '64',
      dimensions: '2400 × 3200',
      sizeLabel: '4.2 MB',
    },
  },
  {
    id: 'seed-brutalist-light',
    title: 'Atrium Diagonal Light',
    folderId: 'architecture',
    src: brutalistLightImg,
    aspectRatio: '4/3',
    capturedAt: 'Nov 04, 2026',
    location: 'Basel Pavilion',
    favorite: true,
    exif: {
      camera: 'Leica M11',
      lens: 'Summilux 35mm',
      aperture: 'f/5.6',
      shutter: '1/500s',
      iso: '125',
      dimensions: '3200 × 2400',
      sizeLabel: '3.8 MB',
    },
  },
  {
    id: 'seed-kyoto-rain',
    title: 'Lantern Alley After Rain',
    folderId: 'evenings',
    src: kyotoRainImg,
    aspectRatio: '3/4',
    capturedAt: 'Nov 16, 2026',
    location: 'Higashiyama',
    favorite: false,
    exif: {
      camera: 'Fujifilm GFX100S',
      lens: '55mm f/1.7',
      aperture: 'f/2',
      shutter: '1/80s',
      iso: '800',
      dimensions: '2400 × 3200',
      sizeLabel: '4.9 MB',
    },
  },
  {
    id: 'seed-desert-dunes',
    title: 'Dune Ridge Curve',
    folderId: 'landscapes',
    src: desertDunesImg,
    aspectRatio: '4/3',
    capturedAt: 'Sep 29, 2026',
    location: 'Namib Coast',
    favorite: true,
    exif: {
      camera: 'Sony A7R V',
      lens: '70-200mm GM II',
      aperture: 'f/11',
      shutter: '1/250s',
      iso: '100',
      dimensions: '3200 × 2400',
      sizeLabel: '3.5 MB',
    },
  },
  {
    id: 'seed-glass-botanical',
    title: 'Conservatory Dew',
    folderId: 'botanical',
    src: glassBotanicalImg,
    aspectRatio: '1/1',
    capturedAt: 'Dec 02, 2026',
    location: 'Glasshouse Wing',
    favorite: false,
    exif: {
      camera: 'Leica Q3',
      lens: 'Summilux 28mm',
      aperture: 'f/2.8',
      shutter: '1/160s',
      iso: '200',
      dimensions: '2800 × 2800',
      sizeLabel: '3.1 MB',
    },
  },
  {
    id: 'seed-ocean-horizon',
    title: 'Blue Hour Horizon',
    folderId: 'evenings',
    src: oceanHorizonImg,
    aspectRatio: '4/3',
    capturedAt: 'Dec 11, 2026',
    location: 'North Headland',
    favorite: false,
    exif: {
      camera: 'Hasselblad X2D 100C',
      lens: '90mm f/2.5V',
      aperture: 'f/16',
      shutter: '15s',
      iso: '64',
      dimensions: '3200 × 2400',
      sizeLabel: '2.9 MB',
    },
  },
];

interface PhotoMetaOverride {
  favorite?: boolean;
  folderId?: string;
  title?: string;
}

type StoredMetaOverrides = Record<string, PhotoMetaOverride>;

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Gracefully ignore storage quota or privacy-mode errors
  }
}

export function loadAnimationSettings(): AnimationSettings {
  const saved = safeReadJson<Partial<AnimationSettings>>(STORAGE_KEYS.settings, {});
  return {
    ...DEFAULT_ANIMATION_SETTINGS,
    ...saved,
    intensity:
      typeof saved.intensity === 'number'
        ? Math.min(100, Math.max(30, saved.intensity))
        : DEFAULT_ANIMATION_SETTINGS.intensity,
  };
}

export function saveAnimationSettings(settings: AnimationSettings): void {
  safeWriteJson(STORAGE_KEYS.settings, settings);
}

export function loadViewMode(): ViewMode {
  const saved = safeReadJson<string>(STORAGE_KEYS.viewMode, 'grid');
  return saved === 'list' ? 'list' : 'grid';
}

export function saveViewMode(mode: ViewMode): void {
  safeWriteJson(STORAGE_KEYS.viewMode, mode);
}

export function loadGridColumns(): number {
  const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
  const fallback = isDesktop ? 4 : 3;
  const saved = safeReadJson<number | null>(STORAGE_KEYS.gridColumns, null);
  if (typeof saved === 'number' && Number.isFinite(saved)) {
    return Math.max(1, Math.min(8, Math.round(saved)));
  }
  return fallback;
}

export function saveGridColumns(columns: number): void {
  safeWriteJson(STORAGE_KEYS.gridColumns, Math.max(1, Math.min(8, Math.round(columns))));
}

export function loadThemeMode(): ThemeMode {
  const saved = safeReadJson<string | null>(STORAGE_KEYS.theme, null);
  if (saved === 'light' || saved === 'dark') return saved;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function saveThemeMode(theme: ThemeMode): void {
  safeWriteJson(STORAGE_KEYS.theme, theme);
}

export function loadCustomFolders(): FolderItem[] {
  const saved = safeReadJson<FolderItem[] | null>(STORAGE_KEYS.folders, null);
  if (!saved || !Array.isArray(saved)) return DEFAULT_USER_FOLDERS;
  return saved;
}

export function saveCustomFolders(folders: FolderItem[]): void {
  safeWriteJson(STORAGE_KEYS.folders, folders);
}

export function loadMetaOverrides(): StoredMetaOverrides {
  return safeReadJson<StoredMetaOverrides>(STORAGE_KEYS.metaOverrides, {});
}

export function saveMetaOverride(photoId: string, override: PhotoMetaOverride): void {
  const current = loadMetaOverrides();
  current[photoId] = { ...current[photoId], ...override };
  safeWriteJson(STORAGE_KEYS.metaOverrides, current);
}

export function loadDeletedSeedIds(): string[] {
  return safeReadJson<string[]>(STORAGE_KEYS.deletedSeedIds, []);
}

export function markSeedPhotoDeleted(photoId: string): void {
  const current = new Set(loadDeletedSeedIds());
  current.add(photoId);
  safeWriteJson(STORAGE_KEYS.deletedSeedIds, Array.from(current));
}

export function loadCustomOrder(): string[] {
  return safeReadJson<string[]>(STORAGE_KEYS.customOrder, []);
}

export function saveCustomOrder(ids: string[]): void {
  safeWriteJson(STORAGE_KEYS.customOrder, ids);
}

/** IndexedDB helpers for storing real imported image files locally */
function openMediaDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadLocalUploadedPhotos(): Promise<PhotoItem[]> {
  try {
    const db = await openMediaDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as PhotoItem[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function persistLocalPhoto(photo: PhotoItem): Promise<void> {
  try {
    const db = await openMediaDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(photo);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Allow session use even if IndexedDB is blocked
  }
}

export async function deleteLocalPhoto(photoId: string): Promise<void> {
  try {
    const db = await openMediaDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(photoId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore deletion errors in restricted contexts
  }
}

export async function clearUploadedPhotos(): Promise<void> {
  try {
    const db = await openMediaDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export function resetLibraryState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.folders);
    window.localStorage.removeItem(STORAGE_KEYS.metaOverrides);
    window.localStorage.removeItem(STORAGE_KEYS.deletedSeedIds);
    window.localStorage.removeItem(STORAGE_KEYS.customOrder);
  } catch {
    // Ignore
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function loadAllLibraryPhotos(): Promise<PhotoItem[]> {
  const overrides = loadMetaOverrides();
  const deletedSeeds = new Set(loadDeletedSeedIds());
  const customOrder = loadCustomOrder();

  const uploaded = await loadLocalUploadedPhotos();
  const seeds = SEED_PHOTOS.filter((item) => !deletedSeeds.has(item.id));

  const merged = [...uploaded, ...seeds].map((photo) => {
    const override = overrides[photo.id];
    if (!override) return photo;
    return {
      ...photo,
      favorite: override.favorite ?? photo.favorite,
      folderId: override.folderId ?? photo.folderId,
      title: override.title ?? photo.title,
    };
  });

  if (customOrder.length > 0) {
    const orderIndex = new Map(customOrder.map((id, idx) => [id, idx]));
    merged.sort((a, b) => {
      const ia = orderIndex.has(a.id) ? (orderIndex.get(a.id) as number) : Number.MAX_SAFE_INTEGER;
      const ib = orderIndex.has(b.id) ? (orderIndex.get(b.id) as number) : Number.MAX_SAFE_INTEGER;
      return ia - ib;
    });
  }

  return merged;
}

/** Reads an uploaded image File into a persistent PhotoItem with dimensions */
export function readImageFileAsPhoto(file: File, targetFolderId: string): Promise<PhotoItem> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onload = () => {
        const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
        let aspectRatio: PhotoItem['aspectRatio'] = '4/3';
        if (ratio < 0.88) aspectRatio = '3/4';
        else if (ratio <= 1.15) aspectRatio = '1/1';

        const now = new Date();
        const dateLabel = now.toLocaleDateString('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        });

        const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Untitled Photo';

        resolve({
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          title: cleanTitle,
          folderId: targetFolderId === 'all' || targetFolderId === 'favorites' ? 'landscapes' : targetFolderId,
          src: dataUrl,
          aspectRatio,
          capturedAt: dateLabel,
          location: 'Local Device',
          favorite: false,
          isLocalUpload: true,
          exif: {
            camera: 'Imported File',
            lens: file.type.replace('image/', '').toUpperCase() || 'IMAGE',
            aperture: '—',
            shutter: '—',
            iso: '—',
            dimensions: `${img.naturalWidth} × ${img.naturalHeight}`,
            sizeLabel: formatBytes(file.size),
          },
        });
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
