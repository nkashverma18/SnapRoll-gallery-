import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  FolderPlus,
  Heart,
  LayoutGrid,
  List,
  Search,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AppTab, FolderItem, PhotoItem, ViewMode } from './types/gallery';
import {
  clearUploadedPhotos,
  DEFAULT_USER_FOLDERS,
  deleteLocalPhoto,
  loadAllLibraryPhotos,
  loadCustomFolders,
  loadGridColumns,
  loadViewMode,
  markSeedPhotoDeleted,
  persistLocalPhoto,
  readImageFileAsPhoto,
  resetLibraryState,
  saveCustomFolders,
  saveGridColumns,
  saveMetaOverride,
  saveViewMode,
  SYSTEM_FOLDERS,
} from './services/storageService';
import {
  checkHandlePermission,
  clearSavedDirectoryHandle,
  FsDirectoryHandle,
  loadAccessGranted,
  loadSavedDirectoryHandle,
  ProgressiveScanBatch,
  readWebkitDirectoryProgressive,
  requestHandlePermission,
  revokeObjectUrls,
  saveAccessGranted,
  saveDirectoryHandle,
  scanDirectoryHandleProgressive,
  supportsDirectoryPicker,
} from './services/localAccessService';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import {
  LiquidGlassButton,
  LiquidGlassFilterDefs,
  LiquidGlassSurface,
} from './components/LiquidGlass';
import { MagneticBackground } from './components/MagneticBackground';
import { MagneticButton } from './components/MagneticButton';
import { FolderCarousel } from './components/FolderCarousel';
import { OriginRect, SpringDraggablePhoto } from './components/SpringDraggablePhoto';
import { CircularOrbitShowcase } from './components/CircularOrbitShowcase';
import { PhotoLightbox } from './components/PhotoLightbox';
import { PhotoFocusOverlay } from './components/PhotoFocusOverlay';
import { StoragePermissionPrompt } from './components/StoragePermissionPrompt';
import { CreateFolderModal } from './components/CreateFolderModal';
import { BottomNav } from './components/BottomNav';
import { SettingsView } from './components/SettingsView';

const PERMISSION_DISMISSED_KEY = 'snap_gallery_permission_dismissed_v1';

function getWeekdayLabel(dateText: string): string {
  const parsed = new Date(dateText);
  if (Number.isNaN(parsed.getTime())) return 'Recent';
  return parsed.toLocaleDateString('en-US', { weekday: 'long' });
}

function getFullDateHeading(dateText: string): string {
  const parsed = new Date(dateText);
  if (Number.isNaN(parsed.getTime())) return dateText;
  return parsed.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function getMinMaxCols(width: number): { min: number; max: number } {
  if (width >= 1280) return { min: 2, max: 8 };
  if (width >= 768) return { min: 2, max: 6 };
  return { min: 1, max: 5 };
}

const GalleryShell: React.FC = () => {
  const { effective } = useSettings();
  const dirInputRef = useRef<HTMLInputElement | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const scanAbortRef = useRef<AbortController | null>(null);

  // Track two-finger pinch zoom state
  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startCols: number;
  }>({ active: false, startDist: 0, startCols: 3 });

  const [activeTab, setActiveTab] = useState<AppTab>('library');
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [customFolders, setCustomFolders] = useState<FolderItem[]>(() =>
    loadCustomFolders()
  );
  const [activeFolderId, setActiveFolderId] = useState<string>('all');
  const [viewMode, setViewMode] = useState<ViewMode>(() => loadViewMode());
  const [gridColumns, setGridColumns] = useState<number>(() => loadGridColumns());
  const [zoomHudLabel, setZoomHudLabel] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [isDragOverWindow, setIsDragOverWindow] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Local photo storage permission state (once granted, all prompts stay completely hidden)
  const [accessGranted, setAccessGranted] = useState<boolean>(() => loadAccessGranted());
  const [savedHandle, setSavedHandle] = useState<FsDirectoryHandle | null>(null);
  const [connectedFolderName, setConnectedFolderName] = useState<string | null>(null);
  const [isScanningFolder, setIsScanningFolder] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [promptDismissed, setPromptDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(PERMISSION_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Shared-element hold focus overlay state (origin rect + live pointer + photo)
  const [focusState, setFocusState] = useState<{
    photo: PhotoItem;
    pointer: { x: number; y: number };
    originRect: OriginRect;
  } | null>(null);

  const showToast = useCallback((message: string) => {
    setFeedbackMessage(message);
  }, []);

  const flashZoomHud = useCallback((cols: number) => {
    setZoomHudLabel(`${cols} ${cols === 1 ? 'column' : 'columns'}`);
  }, []);

  useEffect(() => {
    if (!feedbackMessage) return;
    const t = window.setTimeout(() => setFeedbackMessage(null), 2600);
    return () => window.clearTimeout(t);
  }, [feedbackMessage]);

  useEffect(() => {
    if (!zoomHudLabel) return;
    const t = window.setTimeout(() => setZoomHudLabel(null), 950);
    return () => window.clearTimeout(t);
  }, [zoomHudLabel]);

  useEffect(() => {
    saveGridColumns(gridColumns);
  }, [gridColumns]);

  // Cancel any in-flight scan and revoke object URLs on unmount
  useEffect(() => {
    return () => {
      scanAbortRef.current?.abort();
      revokeObjectUrls(objectUrlsRef.current);
      objectUrlsRef.current = [];
    };
  }, []);

  const startProgressiveScan = useCallback(
    async (
      run: (
        onBatch: (batch: ProgressiveScanBatch) => void,
        urlsSink: string[],
        signal: AbortSignal
      ) => Promise<void>
    ) => {
      scanAbortRef.current?.abort();
      const controller = new AbortController();
      scanAbortRef.current = controller;

      revokeObjectUrls(objectUrlsRef.current);
      const nextUrls: string[] = [];
      objectUrlsRef.current = nextUrls;

      setPermissionError(null);
      setIsScanningFolder(true);
      setLoading(false);

      let receivedAny = false;
      saveAccessGranted(true);
      setAccessGranted(true);
      setPromptDismissed(true);

      try {
        await run(
          (batch) => {
            if (controller.signal.aborted) return;
            setConnectedFolderName(batch.folderName);

            if (batch.photos.length > 0) {
              if (!receivedAny) {
                receivedAny = true;
                setPhotos(batch.photos);
                setActiveFolderId('all');
                setActiveTab('library');
              } else {
                setPhotos((prev) => [...prev, ...batch.photos]);
              }
            }

            if (batch.folders.length > 0) {
              setCustomFolders(batch.folders);
            }

            if (batch.done) {
              setIsScanningFolder(false);
            }
          },
          nextUrls,
          controller.signal
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsScanningFolder(false);
        }
      }
    },
    []
  );

  // Initial load: silently reconnect if handle is already granted, otherwise load clean gallery
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      const handle = await loadSavedDirectoryHandle();
      if (!cancelled && handle) {
        setSavedHandle(handle);
        const state = await checkHandlePermission(handle);
        if (state === 'granted' && !cancelled) {
          await startProgressiveScan((onBatch, urlsSink, signal) =>
            scanDirectoryHandleProgressive(handle, onBatch, urlsSink, { signal })
          );
          return;
        }
      }

      const loaded = await loadAllLibraryPhotos();
      if (!cancelled) {
        setPhotos(loaded);
        setLoading(false);
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, [startProgressiveScan]);

  useEffect(() => {
    saveViewMode(viewMode);
  }, [viewMode]);

  useEffect(() => {
    if (!connectedFolderName) {
      saveCustomFolders(customFolders);
    }
  }, [customFolders, connectedFolderName]);

  // Two-finger pinch-to-zoom & Ctrl+Wheel grid column adjustment (like iPhone Photos)
  const adjustGridColumns = useCallback(
    (delta: number) => {
      setGridColumns((prev) => {
        const { min, max } = getMinMaxCols(window.innerWidth);
        const next = Math.max(min, Math.min(max, prev + delta));
        if (next !== prev) flashZoomHud(next);
        return next;
      });
    },
    [flashZoomHud]
  );

  useEffect(() => {
    const el = gridContainerRef.current;
    if (!el || activeTab !== 'library' || viewMode !== 'grid') return;

    const getTouchDist = (t: TouchList) => {
      const dx = t[0].clientX - t[1].clientX;
      const dy = t[0].clientY - t[1].clientY;
      return Math.hypot(dx, dy);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinchRef.current = {
          active: true,
          startDist: getTouchDist(e.touches),
          startCols: gridColumns,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const p = pinchRef.current;
      if (!p.active || e.touches.length !== 2) return;
      e.preventDefault();

      const dist = getTouchDist(e.touches);
      const ratio = dist / Math.max(1, p.startDist);
      const { min, max } = getMinMaxCols(window.innerWidth);

      // Spread fingers apart (ratio > 1) => zoom IN => fewer, BIGGER photos
      // Pinch fingers together (ratio < 1) => zoom OUT => more, SMALLER photos
      let colDelta = 0;
      if (ratio >= 1.7) colDelta = -2;
      else if (ratio >= 1.24) colDelta = -1;
      else if (ratio <= 0.56) colDelta = 2;
      else if (ratio <= 0.78) colDelta = 1;

      const nextCols = Math.max(min, Math.min(max, p.startCols + colDelta));
      setGridColumns((prev) => {
        if (prev !== nextCols) {
          flashZoomHud(nextCols);
          return nextCols;
        }
        return prev;
      });
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchRef.current.active = false;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      // Wheel up / pinch-out (deltaY < 0) => Zoom IN => fewer larger columns
      if (e.deltaY < -8) adjustGridColumns(-1);
      else if (e.deltaY > 8) adjustGridColumns(1);
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, [activeTab, adjustGridColumns, flashZoomHud, gridColumns, viewMode]);

  const handleGrantLocalFolderAccess = useCallback(async () => {
    setPermissionError(null);

    if (supportsDirectoryPicker() && window.showDirectoryPicker) {
      try {
        const handle = await window.showDirectoryPicker({
          id: 'snap-gallery-photos',
          mode: 'read',
        });
        await saveDirectoryHandle(handle);
        setSavedHandle(handle);
        await startProgressiveScan((onBatch, urlsSink, signal) =>
          scanDirectoryHandleProgressive(handle, onBatch, urlsSink, { signal })
        );
        return;
      } catch (err) {
        const name = (err as Error)?.name;
        if (name === 'AbortError') return;
        dirInputRef.current?.click();
        return;
      }
    }

    dirInputRef.current?.click();
  }, [startProgressiveScan]);

  const handleReconnectSavedFolder = useCallback(async () => {
    if (!savedHandle) {
      void handleGrantLocalFolderAccess();
      return;
    }

    setPermissionError(null);
    try {
      const state = await requestHandlePermission(savedHandle);
      if (state === 'granted') {
        await startProgressiveScan((onBatch, urlsSink, signal) =>
          scanDirectoryHandleProgressive(savedHandle, onBatch, urlsSink, { signal })
        );
      } else {
        setPermissionError('Access was declined. You can try again anytime in Settings.');
      }
    } catch {
      setPermissionError('Could not restore access. Please grant access again.');
    }
  }, [handleGrantLocalFolderAccess, savedHandle, startProgressiveScan]);

  const handleDisconnectFolder = useCallback(async () => {
    scanAbortRef.current?.abort();
    await clearSavedDirectoryHandle();
    revokeObjectUrls(objectUrlsRef.current);
    objectUrlsRef.current = [];
    setAccessGranted(false);
    setSavedHandle(null);
    setConnectedFolderName(null);
    setCustomFolders(loadCustomFolders());
    const restored = await loadAllLibraryPhotos();
    setPhotos(restored);
    setActiveFolderId('all');
    showToast('Photo access cleared.');
  }, [showToast]);

  const handleDirectoryFallbackChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList?.length) return;
    const filesCopy = Array.from(fileList);
    e.target.value = '';
    void startProgressiveScan((onBatch, urlsSink, signal) =>
      readWebkitDirectoryProgressive(filesCopy, onBatch, urlsSink, { signal })
    );
  };

  const handleDismissPermissionPrompt = () => {
    setPromptDismissed(true);
    try {
      window.localStorage.setItem(PERMISSION_DISMISSED_KEY, '1');
    } catch {
      // Ignore
    }
  };

  const allFolders = useMemo(
    () => [...SYSTEM_FOLDERS, ...customFolders],
    [customFolders]
  );

  const folderCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: photos.length,
      favorites: photos.filter((p) => p.favorite).length,
    };
    for (const f of customFolders) {
      counts[f.id] = photos.filter((p) => p.folderId === f.id).length;
    }
    return counts;
  }, [photos, customFolders]);

  const filteredPhotos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return photos.filter((photo) => {
      if (activeFolderId === 'favorites' && !photo.favorite) return false;
      if (
        activeFolderId !== 'all' &&
        activeFolderId !== 'favorites' &&
        photo.folderId !== activeFolderId
      ) {
        return false;
      }
      if (!q) return true;
      return (
        photo.title.toLowerCase().includes(q) ||
        photo.location.toLowerCase().includes(q) ||
        photo.exif.camera.toLowerCase().includes(q) ||
        photo.capturedAt.toLowerCase().includes(q)
      );
    });
  }, [photos, activeFolderId, searchQuery]);

  // Group filtered photos cleanly by captured date (iPhone Photos / screenshot style)
  const groupedPhotos = useMemo(() => {
    const map = new Map<string, PhotoItem[]>();
    for (const photo of filteredPhotos) {
      const key = photo.capturedAt || 'Recent';
      const existing = map.get(key);
      if (existing) existing.push(photo);
      else map.set(key, [photo]);
    }
    return Array.from(map.entries()).map(([dateKey, items]) => ({
      dateKey,
      heading: getFullDateHeading(dateKey),
      weekday: getWeekdayLabel(dateKey),
      metaRight: items[0]?.location || `${items.length} Photos`,
      items,
    }));
  }, [filteredPhotos]);

  const uploadedCount = useMemo(
    () => photos.filter((p) => p.isLocalUpload).length,
    [photos]
  );

  const handleDropFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) return;

      const imported: PhotoItem[] = [];
      for (const file of files) {
        try {
          const item = await readImageFileAsPhoto(file, activeFolderId);
          await persistLocalPhoto(item);
          imported.push(item);
        } catch {
          // Skip unreadable files
        }
      }

      if (imported.length > 0) {
        setPhotos((prev) => [...imported, ...prev]);
        setActiveTab('library');
        showToast(
          imported.length === 1
            ? 'Added 1 local photo.'
            : `Added ${imported.length} local photos.`
        );
      }
    },
    [activeFolderId, showToast]
  );

  const handleToggleFavorite = useCallback((photoId: string) => {
    setPhotos((prev) =>
      prev.map((p) => {
        if (p.id !== photoId) return p;
        const nextFav = !p.favorite;
        saveMetaOverride(photoId, { favorite: nextFav });
        return { ...p, favorite: nextFav };
      })
    );
    setFocusState((prev) =>
      prev && prev.photo.id === photoId
        ? { ...prev, photo: { ...prev.photo, favorite: !prev.photo.favorite } }
        : prev
    );
  }, []);

  const handleMoveToFolder = useCallback(
    (photoId: string, folderId: string) => {
      setPhotos((prev) =>
        prev.map((p) => {
          if (p.id !== photoId) return p;
          saveMetaOverride(photoId, { folderId });
          return { ...p, folderId };
        })
      );
      setFocusState((prev) =>
        prev && prev.photo.id === photoId
          ? { ...prev, photo: { ...prev.photo, folderId } }
          : prev
      );
      const targetName =
        customFolders.find((f) => f.id === folderId)?.name ?? 'Folder';
      showToast(`Moved photo to ${targetName}.`);
    },
    [customFolders, showToast]
  );

  const handleDeletePhoto = useCallback(
    async (photoId: string) => {
      const target = photos.find((p) => p.id === photoId);
      if (!target) return;

      if (target.isLocalUpload && !target.src.startsWith('blob:')) {
        await deleteLocalPhoto(photoId);
      } else if (!target.isLocalUpload) {
        markSeedPhotoDeleted(photoId);
      }

      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
      setLightboxIndex((current) => {
        if (current === null) return null;
        if (filteredPhotos.length <= 1) return null;
        return Math.min(current, filteredPhotos.length - 2);
      });

      showToast('Removed photo from gallery.');
    },
    [filteredPhotos.length, photos, showToast]
  );

  const handleCreateFolder = useCallback(
    (name: string, description: string) => {
      const slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const id = `${slug || 'folder'}-${Date.now().toString(36).slice(-4)}`;
      const newFolder: FolderItem = {
        id,
        name,
        description,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setCustomFolders((prev) => [...prev, newFolder]);
      setActiveFolderId(id);
      showToast(`Created folder “${name}”.`);
    },
    [showToast]
  );

  const handleDeleteFolder = useCallback(
    (folderId: string) => {
      const fallbackId =
        customFolders.find((f) => f.id !== folderId)?.id ?? 'landscapes';
      setPhotos((prev) =>
        prev.map((p) => {
          if (p.folderId !== folderId) return p;
          saveMetaOverride(p.id, { folderId: fallbackId });
          return { ...p, folderId: fallbackId };
        })
      );
      setCustomFolders((prev) => prev.filter((f) => f.id !== folderId));
      if (activeFolderId === folderId) setActiveFolderId('all');
      showToast('Folder removed. Photos moved safely.');
    },
    [activeFolderId, customFolders, showToast]
  );

  const handleClearUploads = useCallback(async () => {
    await clearUploadedPhotos();
    revokeObjectUrls(objectUrlsRef.current);
    objectUrlsRef.current = [];
    setConnectedFolderName(null);
    setPhotos((prev) => prev.filter((p) => !p.isLocalUpload));
    showToast('Cleared local photo cache.');
  }, [showToast]);

  const handleResetLibrary = useCallback(async () => {
    await clearUploadedPhotos();
    await clearSavedDirectoryHandle();
    revokeObjectUrls(objectUrlsRef.current);
    objectUrlsRef.current = [];
    setSavedHandle(null);
    setConnectedFolderName(null);
    resetLibraryState();
    setCustomFolders(DEFAULT_USER_FOLDERS);
    setActiveFolderId('all');
    const restored = await loadAllLibraryPhotos();
    setPhotos(restored);
    showToast('Restored default library.');
  }, [showToast]);

  const handleWindowDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (Array.from(e.dataTransfer.types).includes('Files')) {
      e.preventDefault();
      if (!isDragOverWindow) setIsDragOverWindow(true);
    }
  };

  const handleWindowDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.currentTarget === e.target) setIsDragOverWindow(false);
  };

  const handleWindowDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverWindow(false);
    if (e.dataTransfer.files?.length) {
      void handleDropFiles(e.dataTransfer.files);
    }
  };

  const openPhotoInLightbox = useCallback(
    (photo: PhotoItem) => {
      const idx = filteredPhotos.findIndex((p) => p.id === photo.id);
      if (idx >= 0) {
        setLightboxIndex(idx);
      } else {
        setActiveFolderId('all');
        setSearchQuery('');
        const globalIdx = photos.findIndex((p) => p.id === photo.id);
        if (globalIdx >= 0) setLightboxIndex(globalIdx);
      }
    },
    [filteredPhotos, photos]
  );

  const handleHoldFocus = useCallback(
    (
      photo: PhotoItem,
      pointer: { x: number; y: number },
      originRect: OriginRect
    ) => {
      setFocusState({ photo, pointer, originRect });
    },
    []
  );

  const activeFolderLabel =
    activeFolderId === 'all'
      ? connectedFolderName || 'Photos'
      : allFolders.find((f) => f.id === activeFolderId)?.name ?? 'Photos';

  // Once user grants access once, never show permission banners or storage messages in the gallery
  const shouldShowPermissionPrompt =
    !accessGranted && !connectedFolderName && !promptDismissed;

  const gridGapClass = gridColumns >= 5 ? 'gap-1' : gridColumns >= 4 ? 'gap-1.5' : 'gap-2';
  const isCompactTile = gridColumns >= 5;

  return (
    <div
      className="relative min-h-dvh overflow-x-clip"
      onDragOver={handleWindowDragOver}
      onDragLeave={handleWindowDragLeave}
      onDrop={handleWindowDrop}
    >
      <LiquidGlassFilterDefs />
      <MagneticBackground />

      {/* Hidden directory picker fallback */}
      <input
        ref={dirInputRef}
        type="file"
        multiple
        accept="image/*"
        webkitdirectory=""
        className="hidden"
        onChange={handleDirectoryFallbackChange}
      />

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-5xl px-3.5 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-8">
        {/* IMAGES TAB — clean iPhone Photos / modern mobile gallery layout */}
        {activeTab === 'library' && (
          <div className="space-y-4">
            {/* Native-style top header row matching screenshot */}
            <header className="flex items-start justify-between gap-4 pt-1">
              <div className="min-w-0">
                <h1 className="truncate text-[32px] font-semibold leading-tight tracking-[-0.03em] text-[var(--text-primary)] sm:text-[36px]">
                  {activeFolderLabel}
                </h1>
                <p className="font-tabular mt-0.5 text-sm text-[var(--text-secondary)]">
                  {filteredPhotos.length}{' '}
                  {filteredPhotos.length === 1 ? 'Photo' : 'Photos'}
                </p>
              </div>

              {/* Right circular glass icon buttons (clean native gallery header) */}
              <div className="flex shrink-0 items-center gap-2 pt-1">
                <LiquidGlassButton
                  size="icon"
                  aria-label={viewMode === 'grid' ? 'Switch to list view' : 'Switch to grid view'}
                  onClick={() => setViewMode((m) => (m === 'grid' ? 'list' : 'grid'))}
                  className="h-10 w-10 min-h-[40px] min-w-[40px]"
                >
                  {viewMode === 'grid' ? (
                    <List className="h-[18px] w-[18px]" />
                  ) : (
                    <LayoutGrid className="h-[18px] w-[18px]" />
                  )}
                </LiquidGlassButton>

                <LiquidGlassButton
                  size="icon"
                  aria-label="Search photos"
                  aria-pressed={searchOpen}
                  onClick={() => setSearchOpen((s) => !s)}
                  className="h-10 w-10 min-h-[40px] min-w-[40px]"
                >
                  <Search className="h-[18px] w-[18px]" />
                </LiquidGlassButton>

                {!accessGranted && (
                  <MagneticButton strength={0.2}>
                    <LiquidGlassButton
                      size="icon"
                      aria-label="Allow photo access"
                      title="Allow photo access"
                      onClick={handleGrantLocalFolderAccess}
                      className="h-10 w-10 min-h-[40px] min-w-[40px]"
                    >
                      <FolderOpen className="h-[18px] w-[18px]" />
                    </LiquidGlassButton>
                  </MagneticButton>
                )}
              </div>
            </header>

            {/* Optional expandable search input */}
            {(searchOpen || searchQuery) && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title, folder, or camera"
                  aria-label="Search gallery"
                  className="min-h-[44px] w-full rounded-full border border-white/75 bg-white/65 pl-10 pr-10 text-sm text-[var(--text-primary)] backdrop-blur-xl placeholder:text-[var(--text-secondary)]/65 focus:border-violet-500 focus:outline-none dark:border-white/12 dark:bg-white/[0.08]"
                />
                <button
                  type="button"
                  aria-label="Close search"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-slate-900/10 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Full-width frosted capsule slideable folder switcher */}
            <FolderCarousel
              folders={allFolders}
              activeFolderId={activeFolderId}
              counts={folderCounts}
              onSelectFolder={setActiveFolderId}
              onOpenCreateFolder={() => setCreateFolderOpen(true)}
            />

            {/* One-time permission prompt — hidden permanently once user grants access */}
            {shouldShowPermissionPrompt && (
              <StoragePermissionPrompt
                hasSavedHandle={Boolean(savedHandle)}
                isScanning={isScanningFolder}
                errorMessage={permissionError}
                onGrantAccess={handleGrantLocalFolderAccess}
                onReconnectSaved={handleReconnectSavedFolder}
                onContinueWithout={handleDismissPermissionPrompt}
              />
            )}

            {/* Quiet grid zoom strip (complements 2-finger pinch & Ctrl+Wheel) */}
            {viewMode === 'grid' && filteredPhotos.length > 0 && (
              <div className="flex items-center justify-between gap-3 px-0.5 text-xs text-[var(--text-secondary)]">
                <span className="truncate">
                  Pinch to resize grid · Hold any photo to focus
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label="Zoom out grid (more smaller photos)"
                    onClick={() => adjustGridColumns(1)}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/60 text-[var(--text-primary)] backdrop-blur-md transition-colors hover:bg-white dark:bg-white/[0.08] dark:hover:bg-white/[0.15]"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="font-tabular min-w-[2.2rem] text-center text-[11px] font-medium">
                    {gridColumns}×
                  </span>
                  <button
                    type="button"
                    aria-label="Zoom in grid (fewer larger photos)"
                    onClick={() => adjustGridColumns(-1)}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/60 text-[var(--text-primary)] backdrop-blur-md transition-colors hover:bg-white dark:bg-white/[0.08] dark:hover:bg-white/[0.15]"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Show skeleton only while initial load has zero images yet */}
            {loading || (isScanningFolder && filteredPhotos.length === 0) ? (
              <div
                className={`grid ${gridGapClass}`}
                style={{ gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))` }}
              >
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <div
                    key={idx}
                    className="aspect-square animate-pulse rounded-[14px] bg-slate-900/[0.07] dark:bg-white/[0.07]"
                  />
                ))}
              </div>
            ) : filteredPhotos.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-[28px] border border-dashed border-slate-900/15 bg-white/45 px-6 py-16 text-center dark:border-white/15 dark:bg-white/[0.02]">
                <Upload className="mb-3 h-7 w-7 text-[var(--text-secondary)]" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  No images in this view
                </h2>
                <p className="mt-1 max-w-sm text-sm text-[var(--text-secondary)]">
                  {searchQuery
                    ? 'Try clearing your search filter or switching to All Photos.'
                    : 'Allow access to a local photo folder to display all your images automatically.'}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {searchQuery && (
                    <LiquidGlassButton
                      size="sm"
                      onClick={() => setSearchQuery('')}
                    >
                      Clear Search
                    </LiquidGlassButton>
                  )}
                  <LiquidGlassButton
                    variant="primary"
                    size="sm"
                    onClick={handleGrantLocalFolderAccess}
                  >
                    Allow Photo Storage
                  </LiquidGlassButton>
                </div>
              </div>
            ) : viewMode === 'grid' ? (
              <div ref={gridContainerRef} className="space-y-6 pt-1">
                {groupedPhotos.map((group) => (
                  <section key={group.dateKey} className="space-y-2.5">
                    {/* Date header matching screenshot */}
                    <div className="flex items-end justify-between gap-3 px-0.5">
                      <div>
                        <h2 className="text-lg font-semibold leading-tight tracking-tight text-[var(--text-primary)] sm:text-xl">
                          {group.heading}
                        </h2>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {group.weekday}
                        </p>
                      </div>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {group.metaRight}
                        <span aria-hidden="true" className="mx-1.5">
                          ·
                        </span>
                        <span className="font-tabular">{group.items.length}</span>
                      </p>
                    </div>

                    {/* Dynamic pinch-zoomable square photo grid */}
                    <div
                      className={`grid ${gridGapClass} ${
                        effective.canAnimate ? 'transition-[gap] duration-200' : ''
                      }`}
                      style={{
                        gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))`,
                      }}
                    >
                      {group.items.map((photo) => (
                        <SpringDraggablePhoto
                          key={photo.id}
                          photo={photo}
                          compact={isCompactTile}
                          onOpen={openPhotoInLightbox}
                          onHoldFocus={handleHoldFocus}
                          onToggleFavorite={handleToggleFavorite}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              /* List view */
              <div className="divide-y divide-slate-900/[0.07] overflow-hidden rounded-[24px] border border-white/75 bg-white/62 backdrop-blur-xl dark:divide-white/[0.08] dark:border-white/[0.1] dark:bg-white/[0.04]">
                {filteredPhotos.map((photo) => {
                  const folderName =
                    customFolders.find((f) => f.id === photo.folderId)?.name ?? 'Library';
                  return (
                    <div
                      key={photo.id}
                      onClick={() => openPhotoInLightbox(photo)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        const rect = e.currentTarget.getBoundingClientRect();
                        handleHoldFocus(
                          photo,
                          { x: e.clientX, y: e.clientY },
                          {
                            left: rect.left + 16,
                            top: rect.top + 14,
                            width: 72,
                            height: 72,
                          }
                        );
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openPhotoInLightbox(photo);
                        }
                      }}
                      className="flex cursor-pointer items-center gap-4 px-4 py-3 transition-colors hover:bg-white/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violet-500 dark:hover:bg-white/[0.06] sm:px-5"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-slate-200 dark:bg-slate-800 sm:h-[72px] sm:w-[72px]">
                        <img
                          src={photo.src}
                          alt={photo.title}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {photo.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                          {folderName}
                          <span aria-hidden="true" className="mx-1.5">
                            ·
                          </span>
                          {photo.capturedAt}
                        </p>
                        <p className="font-tabular mt-0.5 truncate text-xs text-[var(--text-secondary)]/80">
                          {photo.exif.camera}
                          <span aria-hidden="true" className="mx-1.5">
                            ·
                          </span>
                          {photo.exif.sizeLabel}
                        </p>
                      </div>

                      <button
                        type="button"
                        aria-label={
                          photo.favorite
                            ? `Remove ${photo.title} from favorites`
                            : `Add ${photo.title} to favorites`
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleFavorite(photo.id);
                        }}
                        className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08]"
                      >
                        <Heart
                          className={`h-4 w-4 ${
                            photo.favorite ? 'fill-rose-500 text-rose-500' : ''
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ORBIT TAB */}
        {activeTab === 'orbit' && (
          <div className="space-y-6 pt-1">
            <div>
              <h1 className="text-[32px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
                Orbit
              </h1>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Continuous circular view of your gallery photos. Drag horizontally to rotate or tap to view.
              </p>
            </div>

            <CircularOrbitShowcase
              photos={filteredPhotos.length > 0 ? filteredPhotos : photos}
              onSelectPhoto={openPhotoInLightbox}
              variant="expanded"
            />
          </div>
        )}

        {/* FOLDERS TAB */}
        {activeTab === 'albums' && (
          <div className="space-y-6 pt-1">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-[32px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
                  Folders
                </h1>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {connectedFolderName
                    ? `Synced from “${connectedFolderName}”.`
                    : 'Your local photo folders and albums.'}
                </p>
              </div>
              <MagneticButton strength={0.2}>
                <LiquidGlassButton
                  variant="primary"
                  size="sm"
                  onClick={() => setCreateFolderOpen(true)}
                >
                  <FolderPlus className="h-4 w-4" />
                  <span>New</span>
                </LiquidGlassButton>
              </MagneticButton>
            </div>

            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5">
              {allFolders.map((folder) => {
                const items =
                  folder.id === 'all'
                    ? photos
                    : folder.id === 'favorites'
                    ? photos.filter((p) => p.favorite)
                    : photos.filter((p) => p.folderId === folder.id);
                const cover = items[0];

                return (
                  <article
                    key={folder.id}
                    className="group relative flex flex-col overflow-hidden rounded-[20px] border border-white/75 bg-white/60 backdrop-blur-lg transition-shadow duration-200 hover:shadow-[0_12px_28px_rgba(76,62,128,0.12)] dark:border-white/[0.1] dark:bg-white/[0.04]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveFolderId(folder.id);
                        setActiveTab('library');
                      }}
                      className="block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violet-500"
                    >
                      <div className="relative aspect-square w-full overflow-hidden bg-slate-200/80 dark:bg-slate-800/70">
                        {cover ? (
                          <img
                            src={cover.src}
                            alt={folder.name}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs text-[var(--text-secondary)]">
                            Empty folder
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 p-3.5">
                        <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {folder.name}
                        </h2>
                        <span className="font-tabular shrink-0 text-xs font-medium text-[var(--text-secondary)]">
                          {items.length}
                        </span>
                      </div>
                    </button>

                    {!folder.isSystem && customFolders.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Delete folder ${folder.name}`}
                        onClick={() => handleDeleteFolder(folder.id)}
                        className="absolute right-2.5 top-2.5 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-black/40 text-white/90 backdrop-blur-md transition-opacity hover:bg-rose-600 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* SETTINGS TAB */}
        {activeTab === 'settings' && (
          <div className="pt-1">
            <SettingsView
              totalPhotos={photos.length}
              uploadedCount={uploadedCount}
              folderCount={customFolders.length}
              connectedFolderName={connectedFolderName}
              onConnectFolder={handleGrantLocalFolderAccess}
              onDisconnectFolder={handleDisconnectFolder}
              onClearUploads={handleClearUploads}
              onResetLibrary={handleResetLibrary}
            />
          </div>
        )}
      </main>

      {/* Slideable Floating Liquid Glass Bottom Hotbar (Images · Orbit · Folders · Settings) */}
      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

      {/* Drag-and-drop overlay */}
      {isDragOverWindow && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-6 backdrop-blur-sm">
          <LiquidGlassSurface elevated className="rounded-[28px] px-10 py-8 text-center">
            <Upload className="mx-auto mb-3 h-8 w-8 text-violet-600 dark:text-violet-400" />
            <p className="text-lg font-semibold text-[var(--text-primary)]">
              Drop photos to add
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Saved privately on your device
            </p>
          </LiquidGlassSurface>
        </div>
      )}

      {/* Brief floating zoom density HUD while pinching/resizing grid */}
      {zoomHudLabel && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-6 z-50 -translate-x-1/2"
        >
          <LiquidGlassSurface
            elevated
            className="rounded-full px-4 py-2 text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap"
          >
            Grid · {zoomHudLabel}
          </LiquidGlassSurface>
        </div>
      )}

      {/* Subtle transient feedback toast */}
      {feedbackMessage && !zoomHudLabel && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-6 z-50 -translate-x-1/2 px-4"
        >
          <LiquidGlassSurface
            elevated
            className="rounded-full px-5 py-2.5 text-xs font-medium text-[var(--text-primary)] whitespace-nowrap"
          >
            {feedbackMessage}
          </LiquidGlassSurface>
        </div>
      )}

      {/* Shared-element Origin Zoom Focus Overlay (5–10% light blur + non-closing circular spring dragging) */}
      <PhotoFocusOverlay
        photo={focusState?.photo ?? null}
        folders={allFolders}
        originRect={focusState?.originRect ?? null}
        initialPointer={focusState?.pointer ?? null}
        onClose={() => setFocusState(null)}
        onDelete={handleDeletePhoto}
        onMoveToFolder={handleMoveToFolder}
        onToggleFavorite={handleToggleFavorite}
        onOpenLightbox={openPhotoInLightbox}
      />

      {/* Fullscreen Lightbox */}
      {lightboxIndex !== null && (
        <PhotoLightbox
          photos={filteredPhotos.length > 0 ? filteredPhotos : photos}
          activeIndex={lightboxIndex}
          folders={allFolders}
          onClose={() => setLightboxIndex(null)}
          onChangeIndex={setLightboxIndex}
          onToggleFavorite={handleToggleFavorite}
          onMoveToFolder={handleMoveToFolder}
          onDelete={handleDeletePhoto}
        />
      )}

      {/* Create Folder Modal */}
      <CreateFolderModal
        open={createFolderOpen}
        onClose={() => setCreateFolderOpen(false)}
        onCreate={handleCreateFolder}
      />
    </div>
  );
};

export default function App() {
  return (
    <SettingsProvider>
      <GalleryShell />
    </SettingsProvider>
  );
}
