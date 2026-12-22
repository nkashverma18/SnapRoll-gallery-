export type ViewMode = 'grid' | 'list';

export type AppTab = 'library' | 'albums' | 'orbit' | 'settings';

export type ThemeMode = 'light' | 'dark';

export interface PhotoExif {
  camera: string;
  lens: string;
  aperture: string;
  shutter: string;
  iso: string;
  dimensions: string;
  sizeLabel: string;
}

export interface PhotoItem {
  id: string;
  title: string;
  folderId: string;
  src: string;
  aspectRatio: '3/4' | '4/3' | '1/1';
  capturedAt: string;
  location: string;
  favorite: boolean;
  isLocalUpload?: boolean;
  exif: PhotoExif;
}

export interface FolderItem {
  id: string;
  name: string;
  description: string;
  isSystem?: boolean;
  createdAt: string;
}

export interface AnimationSettings {
  masterEnabled: boolean;
  liquidGlassEnabled: boolean;
  magneticBackgroundEnabled: boolean;
  magneticButtonsEnabled: boolean;
  springDragEnabled: boolean;
  circularOrbitEnabled: boolean;
  intensity: number; // 30 to 100
  lowPerformanceMode: boolean;
  respectSystemReducedMotion: boolean;
}

export interface EffectiveMotionFlags {
  canAnimate: boolean;
  canGlass: boolean;
  canMagneticBg: boolean;
  canMagneticBtn: boolean;
  canSpringDrag: boolean;
  canCircularOrbit: boolean;
  intensityScale: number; // 0.0 to 1.0
  systemReducedMotion: boolean;
  systemReducedTransparency: boolean;
}
