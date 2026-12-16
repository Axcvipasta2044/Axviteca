export interface SmartDocument {
  id: string;
  title: string;
  file_url: string;
  filePath: string;
  description: string;
  author: string;
  category: string;
  categories: string[];
  url: string;
  userId: string;
  views: number;
  downloads: number;
  likes_count: number;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  popular: boolean;
  recent: boolean;
}

export interface SmartCategory {
  id?: string;
  name: string;
  icon?: string;
}

export interface SmartCollection {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  is_public?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface SmartProfile {
  id: string;
  email?: string;
  username?: string;
  avatar?: string | null;
  bio?: string;
  role?: 'user' | 'admin' | 'superadmin' | string;
  is_banned?: boolean;
  created_at?: string;
}

export const CATEGORY_ICON_MAP: Record<string, string> = {
  todas: '/assets/icons/cat-todas.svg',
  educacion: '/assets/icons/cat-educacion.svg',
  programacion: '/assets/icons/cat-programacion.svg',
  tecnologia: '/assets/icons/cat-tecnologia.svg',
  inteligencia_artificial: '/assets/icons/cat-ia.svg',
  ciencia: '/assets/icons/cat-ciencia.svg',
  matematicas: '/assets/icons/cat-matematicas.svg',
  ingenieria: '/assets/icons/cat-ingenieria.svg',
  diseno: '/assets/icons/cat-diseno.svg',
  literatura: '/assets/icons/cat-literatura.svg',
  historia: '/assets/icons/cat-historia.svg',
  ciencias_sociales: '/assets/icons/cat-sociales.svg',
  derecho: '/assets/icons/cat-derecho.svg',
  salud: '/assets/icons/cat-salud.svg',
  negocios: '/assets/icons/cat-negocios.svg',
  idiomas: '/assets/icons/cat-idiomas.svg',
  tesis: '/assets/icons/cat-tesis.svg',
  general: '/assets/icons/cat-general.svg',
};

export const DEFAULT_CATEGORIES = [
  'Educación',
  'Programación',
  'Tecnología',
  'Inteligencia Artificial',
  'Ciencia',
  'Matemáticas',
  'Ingeniería',
  'Diseño',
  'Literatura',
  'Historia',
  'Ciencias Sociales',
  'Derecho',
  'Salud',
  'Negocios',
  'Idiomas',
  'Tesis',
  'General',
];

export const PRIORITY_CATEGORIES = [
  'Todas',
  'Ciencia',
  'Ciencias Sociales',
  'Derecho',
  'Educación',
  'General',
  'Literatura',
  'Programación',
];

const FORBIDDEN_TITLE_PATTERNS = [
  /porno/i,
  /hentai/i,
  /contenido\s*\+?\s*18/i,
  /\+18/i,
  /18\+/i,
];

export function containsForbiddenTitle(title?: string | null): boolean {
  if (!title) return false;
  const normalized = String(title).trim();
  return FORBIDDEN_TITLE_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function filterTitle(title?: string | null): string {
  if (containsForbiddenTitle(title)) {
    return 'Este título contiene palabras prohibidas';
  }
  return title || 'Sin título';
}

export function initials(name?: string | null): string {
  return (name || 'U')
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'U';
}

export function normalizeCategoryKey(name?: string | null): string {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function isImageIcon(icon?: string | null): boolean {
  const value = String(icon || '');
  return /^(https?:|data:image\/|assets\/|\.\.?\/|\/)/i.test(value) || /\.(svg|png|jpe?g|webp|gif)$/i.test(value);
}

export function normalizeAssetPath(path?: string | null): string {
  const value = String(path || '').trim();
  if (!value) return CATEGORY_ICON_MAP.general;
  if (/^(https?:|data:|\/)/i.test(value)) return value;
  if (value.startsWith('assets/')) return `/${value}`;
  if (value.startsWith('./assets/')) return value.slice(1);
  if (value.startsWith('../assets/')) return value.slice(2);
  return value;
}

export function categoryIconFor(name?: string | null, icon?: string | null): string {
  if (isImageIcon(icon)) return normalizeAssetPath(icon);
  return CATEGORY_ICON_MAP[normalizeCategoryKey(name)] || CATEGORY_ICON_MAP.general;
}

export interface CategoryListItem {
  name: string;
  icon: string;
  key: string;
}

export function buildCategoryList(cats?: Array<SmartCategory | string>): CategoryListItem[] {
  const allCats: CategoryListItem[] = [{ name: 'Todas', icon: CATEGORY_ICON_MAP.todas, key: 'all' }];
  const sourceCats = cats?.length ? cats : DEFAULT_CATEGORIES;
  const seen = new Set<string>(['todas']);

  sourceCats.forEach((c) => {
    const name = typeof c === 'string' ? c : c?.name;
    const rawIcon = typeof c === 'string' ? undefined : c?.icon;
    if (!name) return;
    const lower = name.trim().toLowerCase();
    if (seen.has(lower)) return;
    seen.add(lower);
    allCats.push({ name: name.trim(), icon: categoryIconFor(name, rawIcon), key: name.trim() });
  });

  return allCats;
}

export function getDocumentCategories(pdf?: { categories?: string[]; category?: string } | null): string[] {
  const source =
    Array.isArray(pdf?.categories) && pdf.categories.length
      ? pdf.categories
      : pdf?.category
        ? [pdf.category]
        : ['General'];
  const seen = new Set<string>();
  const categories = source
    .map((value) => String(value || '').trim())
    .filter(Boolean)
    .filter((value) => {
      const key = value.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  return categories.length ? categories : ['General'];
}

export function categoryUrl(key?: string): string {
  const k = String(key || '').trim();
  if (!k) return '/categories';
  const params = new URLSearchParams({ all: '1' });
  if (k !== 'all') params.set('category', k);
  return `/dashboard?${params.toString()}`;
}

export function pdfFilename(filename?: string): string {
  const safeName = String(filename || 'documento')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ');
  return /\.pdf$/i.test(safeName) ? safeName : `${safeName || 'documento'}.pdf`;
}

export function urlWithDownloadParam(url: string, filename: string): string {
  try {
    const downloadUrl = new URL(url, typeof window !== 'undefined' ? window.location.href : 'https://localhost');
    if (!downloadUrl.searchParams.has('download')) {
      downloadUrl.searchParams.set('download', pdfFilename(filename));
    }
    return downloadUrl.href;
  } catch {
    return url;
  }
}

export function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent || '');
}

export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export async function downloadPdf(
  url: string,
  filename: string,
  onToast?: (message: string) => void
): Promise<void> {
  if (!url) {
    onToast?.('URL de descarga no disponible');
    return;
  }

  const targetUrl = urlWithDownloadParam(url, filename);

  // Inside Capacitor APK or Android browsers, open via system browser/download manager
  if (isCapacitorNative()) {
    try {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({ url: targetUrl });
      onToast?.('Abriendo descarga');
      return;
    } catch {
      // Fall through to anchor download
    }
  }

  if (isAndroidDevice()) {
    const a = document.createElement('a');
    a.href = targetUrl;
    a.download = pdfFilename(filename);
    a.target = url.includes('supabase.co') ? '_self' : '_blank';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    onToast?.('Descarga iniciada');
    return;
  }

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Error al descargar el archivo');
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = pdfFilename(filename);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    onToast?.('Descarga iniciada');
  } catch {
    const a = document.createElement('a');
    a.href = targetUrl;
    a.download = pdfFilename(filename);
    a.target = '_blank';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    onToast?.('Abriendo en nueva pestaña para descargar');
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}
