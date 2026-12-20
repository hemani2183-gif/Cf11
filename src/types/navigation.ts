export type HubPageId =
  | 'home'
  | 'discovery-lab'
  | 'goty'
  | 'games'
  | 'pc-hardware'
  | 'deals-news'
  | 'apps-builds';

export interface HubNavItem {
  id: HubPageId;
  label: string;
  hash: string;
}

export const HUB_NAV_ITEMS: HubNavItem[] = [
  { id: 'home', label: 'Home', hash: '#top' },
  { id: 'discovery-lab', label: 'Discovery Lab', hash: '#discovery-lab' },
  { id: 'goty', label: 'GOTY', hash: '#goty-hall-of-fame' },
  { id: 'games', label: 'Games', hash: '#studios' },
  { id: 'pc-hardware', label: 'PC Specs & Hardware', hash: '#pc-hardware' },
  { id: 'deals-news', label: 'Deals & News', hash: '#deals-news' },
  { id: 'apps-builds', label: 'Apps & Builds', hash: '#catalog' },
];

export function pageToHash(page: HubPageId): string {
  const found = HUB_NAV_ITEMS.find((item) => item.id === page);
  return found ? found.hash : '#top';
}

export function resolvePageFromHashOrSection(rawHashOrId: string): HubPageId | null {
  const clean = rawHashOrId.replace(/^#/, '').split('&')[0].trim().toLowerCase();
  if (!clean || clean === 'top' || clean === 'home') return 'home';
  if (clean === 'discovery-lab' || clean === 'wheel') return 'discovery-lab';
  if (clean === 'goty' || clean === 'goty-hall-of-fame') return 'goty';
  if (clean === 'games' || clean === 'studios') return 'games';
  if (
    clean === 'pc-hardware' ||
    clean === 'pc-specs' ||
    clean === 'hardware-lab' ||
    clean === 'build-simulator'
  ) {
    return 'pc-hardware';
  }
  if (clean === 'deals-news') return 'deals-news';
  if (clean === 'catalog' || clean === 'apps-builds' || clean === 'winget-kit' || clean === 'desktop-app') {
    return 'apps-builds';
  }
  return null;
}
