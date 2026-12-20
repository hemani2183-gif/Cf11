import { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Globe, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { CatalogProvider, useCatalog } from './context/CatalogContext';
import { CurationProvider } from './context/CurationContext';
import { GamerToolsProvider, useGamerTools } from './context/GamerToolsContext';
import {
  auth,
  db,
  OperationType,
  handleFirestoreError,
  reportFirestoreError,
  testConnection,
} from './lib/firebase';
import {
  BLUEPRINT_LIMITS,
  STARTER_SHOWCASE_RELEASES,
  type ReleaseCategory,
  type ReleaseFormValues,
  type ReleaseItem,
} from './types/release';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar } from './components/TopBar';
import { AmbientCharacterBackdrop } from './components/AmbientCharacterBackdrop';
import { FeaturedSpotlight } from './components/FeaturedSpotlight';
import { GamerDiscoveryLab } from './components/GamerDiscoveryLab';
import { GotyHallOfFameSection } from './components/GotyHallOfFameSection';
import { PublisherLibrarySection } from './components/PublisherLibrarySection';
import { NewsAndDealsSection } from './components/NewsAndDealsSection';
import { CatalogSection, type SortOrder } from './components/CatalogSection';
import { ReleaseDetailModal } from './components/ReleaseDetailModal';
import { UploadReleaseModal } from './components/UploadReleaseModal';
import { DesktopInstallSection } from './components/DesktopInstallSection';
import { HomeHubDirectory } from './components/HomeHubDirectory';
import { PcSpecsAndHardwarePage } from './components/PcSpecsAndHardwarePage';
import { OfflineIndicator } from './components/PWAInstallButton';
import { GameDetailPage } from './components/GameDetailPage';
import { StudioCatalogPage } from './components/StudioCatalogPage';
import { AppUpdateBanner } from './components/AppUpdateBanner';
import { PcRigModal } from './components/PcRigModal';
import { RigSimulationBanner } from './components/RigSimulationBanner';
import { CurationAnnouncementBanner } from './components/CurationAnnouncementBanner';
import { OwnerCurationDrawer } from './components/OwnerCurationDrawer';
import { GpWrappedModal } from './components/GpWrappedModal';
import { CompareDrawerDock, CompareGamesDrawer } from './components/CompareGamesDrawer';
import { WishlistBacklogDrawer } from './components/WishlistBacklogDrawer';
import { QuickViewModal } from './components/QuickViewModal';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { RemoveGameConfirmModal } from './components/RemoveGameConfirmModal';
import { SquadVotingRoomModal } from './components/SquadVotingRoomModal';
import { CanIRunItWidget } from './components/CanIRunItWidget';
import { FlyToWishlistOverlay } from './components/KineticPrimitives';
import { getBestFpsSettingsCheatsheet, getUpscalerSupportTags } from './data/gameIntelligence';
import type { DailyHubPayload } from './data/dailySpotlight';
import type { StudioEntry, StudioGame } from './data/studioGames';
import {
  pageToHash,
  resolvePageFromHashOrSection,
  type HubPageId,
} from './types/navigation';

function parseGameIdFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const searchGame = new URLSearchParams(window.location.search).get('game')?.trim();
  if (searchGame) return searchGame;
  const hash = window.location.hash || '';
  if (!hash.startsWith('#game=')) return null;
  const raw = decodeURIComponent(hash.slice('#game='.length)).trim();
  const cleanId = raw.split('&')[0]?.trim();
  return cleanId || null;
}

function parseStudioIdFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const searchStudio = new URLSearchParams(window.location.search).get('studio')?.trim();
  if (searchStudio) return searchStudio;
  const hash = window.location.hash || '';
  if (!hash.startsWith('#studio=')) return null;
  const id = decodeURIComponent(hash.slice('#studio='.length)).trim();
  return id || null;
}

function parseVoteRoomFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash || '';
  if (!hash.startsWith('#vote=')) return null;
  const id = decodeURIComponent(hash.slice('#vote='.length)).trim();
  return id || null;
}

function parsePageFromLocation(): HubPageId {
  if (typeof window === 'undefined') return 'home';
  const params = new URLSearchParams(window.location.search);
  if (params.get('wheel')) return 'discovery-lab';
  if (params.get('winget')) return 'apps-builds';
  const pageParam = params.get('page')?.trim();
  if (pageParam) {
    const resolved = resolvePageFromHashOrSection(pageParam);
    if (resolved) return resolved;
  }
  const hash = window.location.hash || '';
  if (hash.startsWith('#vote=')) return 'discovery-lab';
  return resolvePageFromHashOrSection(hash) || 'home';
}

function parseEmbedConfigFromSearch(): { mode: 'canirunit' | 'fps'; gameId: string } | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('embed');
  const gameId = params.get('game')?.trim();
  if ((mode === 'canirunit' || mode === 'fps') && gameId) {
    return { mode, gameId };
  }
  return null;
}

function GamersParadiseShell() {
  const { authReady, user, isOwner, authBusy, authError, clearAuthError, signInWithGoogle, signOutUser } =
    useAuth();
  const {
    allEntries,
    serverLoaded,
    findGameEntry,
    findStudioEntry,
    lastGlobalBanner,
    dismissGlobalBanner,
    catalogToast,
  } = useCatalog();

  const {
    backlogMap,
    setGameBacklogStatus,
    toggleCompareGame,
    focusedGameId,
    setBacklogDrawerOpen,
    setCompareDrawerOpen,
  } = useGamerTools();

  const embedConfig = useMemo(() => parseEmbedConfigFromSearch(), []);
  const [releases, setReleases] = useState<ReleaseItem[]>([]);
  const [loadingReleases, setLoadingReleases] = useState(true);
  const [activeCategory, setActiveCategory] = useState<ReleaseCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [selectedStudioId, setSelectedStudioId] = useState('rockstar');
  const [activePage, setActivePage] = useState<HubPageId>(() => parsePageFromLocation());
  const [gameReturnPage, setGameReturnPage] = useState<HubPageId>('games');
  const [studioReturnPage, setStudioReturnPage] = useState<HubPageId>('games');
  const [selectedViewStudioId, setSelectedViewStudioId] = useState<string | null>(() =>
    parseStudioIdFromLocation()
  );
  const [initialCatalogSearch, setInitialCatalogSearch] = useState('');
  const [selectedGameId, setSelectedGameId] = useState<string | null>(() =>
    embedConfig ? null : parseGameIdFromLocation()
  );
  const [gameOpenedFromStudioId, setGameOpenedFromStudioId] = useState<string | null>(null);
  const [activeSquadRoomId, setActiveSquadRoomId] = useState<string | null>(() =>
    parseVoteRoomFromHash()
  );

  const [selectedRelease, setSelectedRelease] = useState<ReleaseItem | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [focusCover, setFocusCover] = useState(false);
  const [editingRelease, setEditingRelease] = useState<ReleaseItem | null>(null);
  const [savingRelease, setSavingRelease] = useState(false);
  const [deletingRelease, setDeletingRelease] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [dailyHub, setDailyHub] = useState<DailyHubPayload | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [curationOpen, setCurationOpen] = useState(false);
  const [quickViewTarget, setQuickViewTarget] = useState<{
    game: StudioGame;
    studio: StudioEntry;
  } | null>(null);

  useEffect(() => {
    const syncFromLocation = () => {
      setSelectedGameId(embedConfig ? null : parseGameIdFromLocation());
      setSelectedViewStudioId(parseStudioIdFromLocation());
      setActiveSquadRoomId(parseVoteRoomFromHash());
      const resolvedPage = parsePageFromLocation();
      if (!parseGameIdFromLocation() && !parseStudioIdFromLocation()) {
        setActivePage(resolvedPage);
      }
    };
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, [embedConfig]);

  // Preload dailyHub when user opens Discovery Lab directly without visiting Home first
  useEffect(() => {
    if (activePage !== 'discovery-lab' || dailyHub) return;
    let cancelled = false;
    void fetch('/api/daily-hub')
      .then((res) => (res.ok ? (res.json() as Promise<DailyHubPayload>) : null))
      .then((payload) => {
        if (!cancelled && payload) {
          setDailyHub(payload);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activePage, dailyHub]);

  // Auto-open Discovery Lab or Apps & Builds from ?wheel= / ?winget= OR deep-link from ?appId= / ?q=
  const [handledDeepQuery, setHandledDeepQuery] = useState(false);
  useEffect(() => {
    if (embedConfig || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('wheel')) {
      setActivePage('discovery-lab');
      window.setTimeout(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 80);
      return;
    }
    if (params.get('winget')) {
      setActivePage('apps-builds');
      window.setTimeout(() => {
        document.getElementById('winget-kit')?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
      return;
    }

    if (handledDeepQuery || params.get('game') || params.get('studio') || allEntries.length === 0) {
      return;
    }
    const appIdParam = params.get('appId')?.trim();
    const qParam = params.get('q')?.trim();
    if (!appIdParam && !qParam) return;

    setHandledDeepQuery(true);
    let matched = appIdParam
      ? allEntries.find((e) => e.game.steamAppId === appIdParam)
      : undefined;

    if (!matched && qParam) {
      const qLower = qParam.toLowerCase().replace(/[™®©]/g, '').trim();
      matched =
        allEntries.find((e) => e.game.title.toLowerCase().replace(/[™®©]/g, '').trim() === qLower) ||
        allEntries.find((e) => e.game.title.toLowerCase().includes(qLower)) ||
        allEntries.find((e) => qLower.includes(e.game.title.toLowerCase().replace(/[™®©]/g, '').trim()));
    }

    if (matched) {
      setSelectedStudioId(matched.studio.id);
      setSelectedGameId(matched.game.id);
    } else if (qParam) {
      setInitialCatalogSearch(qParam);
      setSelectedViewStudioId('all-games');
    }
  }, [embedConfig, handledDeepQuery, allEntries]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        !target ||
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable;

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        setCommandPaletteOpen(true);
      } else if (e.key.toLowerCase() === 'w') {
        const activeId = quickViewTarget?.game.id || selectedGameId || focusedGameId;
        const matched = activeId ? findGameEntry(activeId) : null;
        if (matched) {
          e.preventDefault();
          const currentlySaved = Boolean(backlogMap[matched.game.id]);
          void setGameBacklogStatus(
            matched.game.id,
            matched.game.title,
            currentlySaved ? null : 'wishlist'
          );
          showToast(
            currentlySaved
              ? `Removed ${matched.game.title} from Backlog`
              : `Added ${matched.game.title} to Wishlist`
          );
        } else {
          e.preventDefault();
          setBacklogDrawerOpen(true);
        }
      } else if (e.key.toLowerCase() === 'c') {
        const activeId = quickViewTarget?.game.id || selectedGameId || focusedGameId;
        const matched = activeId ? findGameEntry(activeId) : null;
        if (matched) {
          e.preventDefault();
          const res = toggleCompareGame(matched.game.id);
          showToast(
            res.added
              ? `Added ${matched.game.title} to Compare Matrix`
              : `Removed ${matched.game.title} from Compare`
          );
        } else {
          e.preventDefault();
          setCompareDrawerOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [
    quickViewTarget,
    selectedGameId,
    focusedGameId,
    findGameEntry,
    backlogMap,
    setGameBacklogStatus,
    toggleCompareGame,
    setBacklogDrawerOpen,
    setCompareDrawerOpen,
  ]);

  const openQuickViewById = (gameId: string, _studioId: string) => {
    const entry = findGameEntry(gameId);
    if (entry) {
      setQuickViewTarget({ game: entry.game, studio: entry.studio });
    }
  };

  const selectedGameEntry = useMemo(
    () => (selectedGameId ? findGameEntry(selectedGameId) : null),
    [selectedGameId, findGameEntry]
  );

  useEffect(() => {
    if (quickViewTarget && !findGameEntry(quickViewTarget.game.id)) {
      setQuickViewTarget(null);
    }
  }, [quickViewTarget, findGameEntry]);

  const selectedViewStudio = useMemo(() => {
    if (!selectedViewStudioId || selectedViewStudioId === 'all-games') return null;
    return findStudioEntry(selectedViewStudioId);
  }, [selectedViewStudioId, findStudioEntry]);

  const isViewingCatalogPage =
    selectedViewStudioId === 'all-games' || selectedViewStudio !== null;

  const navigateToPage = (
    page: HubPageId,
    categoryOverride?: ReleaseCategory | 'all',
    subAnchorId?: string
  ) => {
    if (categoryOverride) {
      setActiveCategory(categoryOverride);
    }
    setSelectedGameId(null);
    setGameOpenedFromStudioId(null);
    setSelectedViewStudioId(null);
    setInitialCatalogSearch('');
    setActivePage(page);

    const targetHash =
      subAnchorId && subAnchorId !== pageToHash(page).replace('#', '')
        ? `#${subAnchorId}`
        : pageToHash(page);
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }

    window.setTimeout(() => {
      if (subAnchorId && document.getElementById(subAnchorId)) {
        document.getElementById(subAnchorId)?.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 50);
  };

  const openStudioCatalogPage = (studioId: string | 'all-games', searchFilter = '') => {
    if (studioId !== 'all-games') {
      setSelectedStudioId(studioId);
    }
    setStudioReturnPage(activePage === 'home' ? 'games' : activePage);
    setInitialCatalogSearch(searchFilter);
    setSelectedGameId(null);
    setGameOpenedFromStudioId(null);
    setSelectedViewStudioId(studioId);
    const targetHash = `#studio=${encodeURIComponent(studioId)}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeStudioCatalogPage = () => {
    setSelectedViewStudioId(null);
    setInitialCatalogSearch('');
    const targetPage = studioReturnPage || 'games';
    setActivePage(targetPage);
    if (window.location.hash.startsWith('#studio=')) {
      window.history.pushState(null, '', pageToHash(targetPage));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openGamePage = (gameId: string, studioId: string, fromViewAll = false) => {
    setSelectedStudioId(studioId);
    if (!fromViewAll) {
      setGameReturnPage(activePage);
    }
    setGameOpenedFromStudioId(
      fromViewAll
        ? selectedViewStudioId === 'all-games'
          ? 'all-games'
          : studioId
        : null
    );
    setSelectedGameId(gameId);
    const targetHash = `#game=${encodeURIComponent(gameId)}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeGamePage = () => {
    setSelectedGameId(null);
    if (gameOpenedFromStudioId) {
      const returnStudio = gameOpenedFromStudioId;
      setGameOpenedFromStudioId(null);
      openStudioCatalogPage(returnStudio);
      return;
    }
    const targetPage = gameReturnPage || 'games';
    setActivePage(targetPage);
    if (window.location.hash.startsWith('#game=')) {
      window.history.pushState(null, '', pageToHash(targetPage));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateSection = (sectionId: string, category?: ReleaseCategory | 'all') => {
    const targetPage = resolvePageFromHashOrSection(sectionId) || 'home';
    const isSubAnchor =
      sectionId === 'winget-kit' ||
      sectionId === 'hardware-lab' ||
      sectionId === 'build-simulator';
    navigateToPage(targetPage, category, isSubAnchor ? sectionId : undefined);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    testConnection();
  }, []);

  useEffect(() => {
    if (!authReady) return;

    const releasesPath = 'releases';
    const q = query(
      collection(db, releasesPath),
      where('category', 'in', [...BLUEPRINT_LIMITS.CATEGORIES]),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const loaded: ReleaseItem[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const rawCategory = String(data.category || 'apps');
          const safeCategory: ReleaseCategory =
            rawCategory === 'tools' || rawCategory === 'builds' ? rawCategory : 'apps';
          return {
            id: docSnap.id,
            title: String(data.title || ''),
            category: safeCategory,
            summary: String(data.summary || ''),
            version: String(data.version || 'v1.0.0'),
            targetOs: String(data.targetOs || 'Windows 10 / 11 (64-bit)'),
            coverImageUrl: String(data.coverImageUrl || ''),
            deliveryType: data.deliveryType === 'upload' ? 'upload' : 'url',
            downloadUrl: String(data.downloadUrl || ''),
            fileName: String(data.fileName || ''),
            fileSizeBytes: Number(data.fileSizeBytes || 0),
            sha256: String(data.sha256 || ''),
            featured: Boolean(data.featured),
            authorUid: String(data.authorUid || ''),
            createdAt: data.createdAt || null,
            updatedAt: data.updatedAt || null,
          };
        });
        setReleases(loaded);
        setLoadingReleases(false);
      },
      (error) => {
        setLoadingReleases(false);
        reportFirestoreError(error, OperationType.LIST, releasesPath);
      }
    );

    return unsubscribe;
  }, [authReady]);

  const filteredReleases = useMemo(() => {
    const queryLower = searchQuery.trim().toLowerCase();
    const list = releases.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) {
        return false;
      }
      if (!queryLower) return true;
      return (
        item.title.toLowerCase().includes(queryLower) ||
        item.summary.toLowerCase().includes(queryLower) ||
        item.version.toLowerCase().includes(queryLower) ||
        item.fileName.toLowerCase().includes(queryLower)
      );
    });

    return [...list].sort((a, b) => {
      if (sortOrder === 'name') {
        return a.title.localeCompare(b.title);
      }
      if (sortOrder === 'largest') {
        return (b.fileSizeBytes || 0) - (a.fileSizeBytes || 0);
      }
      const aTime = a.updatedAt?.toMillis?.() ?? a.createdAt?.toMillis?.() ?? 0;
      const bTime = b.updatedAt?.toMillis?.() ?? b.createdAt?.toMillis?.() ?? 0;
      return bTime - aTime;
    });
  }, [releases, activeCategory, searchQuery, sortOrder]);

  const handleSaveRelease = async (values: ReleaseFormValues, existingId?: string) => {
    if (!user || !isOwner) {
      throw new Error('Only the verified hub owner can publish releases.');
    }

    setSavingRelease(true);
    try {
      if (existingId) {
        const ref = doc(db, 'releases', existingId);
        await updateDoc(ref, {
          title: values.title,
          category: values.category,
          summary: values.summary,
          version: values.version,
          targetOs: values.targetOs,
          coverImageUrl: values.coverImageUrl,
          deliveryType: values.deliveryType,
          downloadUrl: values.downloadUrl,
          fileName: values.fileName,
          fileSizeBytes: values.fileSizeBytes,
          sha256: values.sha256,
          featured: values.featured,
          updatedAt: serverTimestamp(),
        });
        showToast('Release updated.');
      } else {
        await addDoc(collection(db, 'releases'), {
          title: values.title,
          category: values.category,
          summary: values.summary,
          version: values.version,
          targetOs: values.targetOs,
          coverImageUrl: values.coverImageUrl,
          deliveryType: values.deliveryType,
          downloadUrl: values.downloadUrl,
          fileName: values.fileName,
          fileSizeBytes: values.fileSizeBytes,
          sha256: values.sha256,
          featured: values.featured,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast("Release published to GAMER's PARADISE.");
      }
    } catch (error) {
      handleFirestoreError(
        error,
        existingId ? OperationType.UPDATE : OperationType.CREATE,
        existingId ? `releases/${existingId}` : 'releases'
      );
    } finally {
      setSavingRelease(false);
    }
  };

  const handleDeleteRelease = async (release: ReleaseItem) => {
    if (!user || !isOwner) return;
    setDeletingRelease(true);
    try {
      const fileMatch = release.downloadUrl.match(/^\/api\/files\/([a-zA-Z0-9_-]+)$/);
      if (release.deliveryType === 'upload' && fileMatch && auth.currentUser) {
        const token = await auth.currentUser.getIdToken();
        await fetch(`/api/files/${fileMatch[1]}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => undefined);
      }

      await deleteDoc(doc(db, 'releases', release.id));
      setSelectedRelease(null);
      showToast('Release deleted.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `releases/${release.id}`);
    } finally {
      setDeletingRelease(false);
    }
  };

  const handleSeedStarterShowcase = async () => {
    if (!user || !isOwner || releases.length > 0) return;
    setSeeding(true);
    try {
      for (const sample of STARTER_SHOWCASE_RELEASES) {
        await addDoc(collection(db, 'releases'), {
          ...sample,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      showToast('Starter apps & tools loaded.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'releases');
    } finally {
      setSeeding(false);
    }
  };

  const openSquadRoom = (roomId: string) => {
    setActiveSquadRoomId(roomId);
    const targetHash = `#vote=${encodeURIComponent(roomId)}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
  };

  const closeSquadRoom = () => {
    setActiveSquadRoomId(null);
    if (window.location.hash.startsWith('#vote=')) {
      window.history.pushState(null, '', '#discovery-lab');
    }
  };

  // Standalone Lightweight <iframe> Mini-Widget Embed Mode (never falls through to full site)
  if (embedConfig) {
    const embedEntry = findGameEntry(embedConfig.gameId);
    if (!embedEntry) {
      return (
        <div className="min-h-screen fluent-mica text-slate-900 dark:text-[#F8FAFC] p-4 flex items-center justify-center">
          <div className="fluent-acrylic purple-glow-panel rounded-2xl w-full max-w-md p-6 text-center space-y-3">
            {!serverLoaded ? (
              <>
                <div className="mx-auto w-7 h-7 rounded-full border-2 border-[#7C3AED] border-t-transparent animate-spin" />
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Loading GAMER&apos;s PARADISE Widget...
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Resolving game hardware &amp; FPS profile for{' '}
                  <span className="font-mono">{embedConfig.gameId}</span>.
                </p>
              </>
            ) : (
              <>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  Embed Widget Target Not Found
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  No catalog entry matched <span className="font-mono">{embedConfig.gameId}</span>.
                </p>
                <a
                  href={window.location.origin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white transition-colors"
                >
                  Browse Full PC Catalog →
                </a>
              </>
            )}
          </div>
        </div>
      );
    }

    const { game, studio } = embedEntry;
    const fpsSheet = getBestFpsSettingsCheatsheet(game);
    const upscalers = getUpscalerSupportTags(game);
    const fullPageUrl = `${window.location.origin}/?game=${encodeURIComponent(game.id)}${embedConfig.mode === 'fps' ? '&tab=fps' : ''}`;
    return (
      <div className="min-h-screen fluent-mica text-slate-900 dark:text-[#F8FAFC] p-3 sm:p-4 flex items-center justify-center">
        <div className="w-full max-w-2xl space-y-3">
          {embedConfig.mode === 'canirunit' ? (
            <CanIRunItWidget
              gameTitle={game.title}
              minSpecs={game.fallbackMinSpecs || []}
              recSpecs={game.fallbackRecSpecs || []}
              compactEmbed
            />
          ) : (
            <div className="fluent-acrylic purple-glow-panel rounded-2xl p-4 sm:p-5 space-y-3">
              <div>
                <div className="text-[11px] font-semibold text-[#6D28D9] dark:text-[#C084FC]">
                  {studio.name} · Best Settings for FPS Cheatsheet
                </div>
                <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {game.title}
                </h1>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {fpsSheet.summary}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                {upscalers.map((u) => (
                  <span
                    key={u.name}
                    className="rounded-md border border-purple-400/30 bg-purple-500/10 px-2 py-0.5 font-semibold text-[#6D28D9] dark:text-[#C084FC]"
                  >
                    {u.name}
                  </span>
                ))}
              </div>
              <div className="divide-y divide-slate-200 dark:divide-white/[0.08] text-xs">
                {fpsSheet.rows.map((row) => (
                  <div key={row.setting} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{row.setting}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{row.visualCost}</div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="font-semibold text-[#6D28D9] dark:text-[#C084FC]">{row.recommended}</div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-300">{row.fpsGain}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="flex items-center justify-between px-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span>GAMER&apos;s PARADISE Embed Widget</span>
            <a
              href={fullPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#6D28D9] dark:text-[#C084FC] hover:underline"
            >
              Open Full Specs &amp; Deals Page →
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen fluent-mica gp-noise-canvas text-slate-900 dark:text-[#F8FAFC] flex flex-col overflow-x-clip transition-colors duration-200 relative">
      <div aria-hidden="true" className="gp-ambient-mesh" />
      <AmbientCharacterBackdrop />
      <TopBar
        isOwner={isOwner}
        isSignedIn={Boolean(user)}
        userName={user?.displayName}
        authBusy={authBusy}
        activePage={activePage}
        hasSubViewOpen={Boolean(selectedGameEntry || isViewingCatalogPage)}
        onSelectPage={(page) => navigateToPage(page)}
        onSelectCategory={setActiveCategory}
        onNavigateSection={handleNavigateSection}
        onSelectGame={(game, studio) => openGamePage(game.id, studio.id, false)}
        onBrowseAllWithQuery={(q) => openStudioCatalogPage('all-games', q)}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenUpload={() => {
          setEditingRelease(null);
          setFocusCover(false);
          setUploadOpen(true);
        }}
        onOpenCuration={isOwner ? () => setCurationOpen(true) : undefined}
        onSignIn={signInWithGoogle}
      />

      <RigSimulationBanner />
      <CurationAnnouncementBanner
        onOpenGame={(gameId, studioId) => openGamePage(gameId, studioId, false)}
      />

      {lastGlobalBanner && (
        <div className="mx-auto max-w-[1280px] w-full px-3 sm:px-6 pt-3">
          <div className="animate-panel-pop rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
            <span className="inline-flex items-center gap-2 font-medium">
              <Globe className="w-4 h-4 shrink-0 text-emerald-500" />
              {lastGlobalBanner}
            </span>
            <button
              type="button"
              onClick={dismissGlobalBanner}
              aria-label="Dismiss catalog notification"
              className="rounded p-1 hover:bg-emerald-500/20"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {authError && (
        <div className="mx-auto max-w-[1280px] w-full px-3 sm:px-6 pt-4">
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex items-center justify-between gap-4 text-sm text-amber-800 dark:text-amber-200">
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              className="text-xs font-medium underline hover:opacity-80"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 relative z-10">
        {selectedGameEntry ? (
          <div key={`game-${selectedGameEntry.game.id}`} className="animate-page-enter">
            <GameDetailPage
              game={selectedGameEntry.game}
              studio={selectedGameEntry.studio}
              backLabel={
                gameOpenedFromStudioId === 'all-games'
                  ? 'Back to All PC Games Catalog'
                  : gameOpenedFromStudioId
                    ? `Back to ${selectedGameEntry.studio.name} Catalog`
                    : gameReturnPage === 'goty'
                      ? 'Back to GOTY Hall of Fame'
                      : gameReturnPage === 'discovery-lab'
                        ? 'Back to Discovery Lab'
                        : gameReturnPage === 'home'
                          ? 'Back to Home'
                          : undefined
              }
              onBack={() => closeGamePage()}
              onSelectGame={(similarGame, similarStudio) =>
                openGamePage(similarGame.id, similarStudio.id, Boolean(gameOpenedFromStudioId))
              }
              onQuickView={(game, studio) => setQuickViewTarget({ game, studio })}
            />
          </div>
        ) : isViewingCatalogPage ? (
          <div
            key={`studio-${selectedViewStudio?.id || 'all-games'}`}
            className="animate-page-enter"
          >
            <StudioCatalogPage
              studio={selectedViewStudio}
              initialSearchQuery={initialCatalogSearch}
              onBack={() => closeStudioCatalogPage()}
              onSelectStudio={(studioId) => openStudioCatalogPage(studioId)}
              onSelectGame={(game, studio) => openGamePage(game.id, studio.id, true)}
              onQuickView={(game, studio) => setQuickViewTarget({ game, studio })}
            />
          </div>
        ) : activePage === 'discovery-lab' ? (
          <div key="page-discovery-lab" className="animate-page-enter">
            <GamerDiscoveryLab
              dailyHub={dailyHub}
              onDailyHubRefresh={setDailyHub}
              onOpenGame={(gameId, studioId) => openGamePage(gameId, studioId, false)}
              onOpenSquadRoom={(roomId) => openSquadRoom(roomId)}
            />
          </div>
        ) : activePage === 'goty' ? (
          <div key="page-goty" className="animate-page-enter">
            <GotyHallOfFameSection
              onSelectGame={(game, studio) => openGamePage(game.id, studio.id, false)}
              onQuickView={(game, studio) => setQuickViewTarget({ game, studio })}
            />
          </div>
        ) : activePage === 'games' ? (
          <div key="page-games" className="animate-page-enter">
            <PublisherLibrarySection
              selectedStudioId={selectedStudioId}
              onSelectStudio={setSelectedStudioId}
              onSelectGame={(game, studio) => openGamePage(game.id, studio.id, false)}
              onQuickView={(game, studio) => setQuickViewTarget({ game, studio })}
              onViewAllStudio={(studio) => openStudioCatalogPage(studio.id)}
              onViewAllCatalog={() => openStudioCatalogPage('all-games')}
            />
          </div>
        ) : activePage === 'pc-hardware' ? (
          <div key="page-pc-hardware" className="animate-page-enter">
            <PcSpecsAndHardwarePage onNavigatePage={(page) => navigateToPage(page)} />
          </div>
        ) : activePage === 'deals-news' ? (
          <div key="page-deals-news" className="animate-page-enter">
            <NewsAndDealsSection />
          </div>
        ) : activePage === 'apps-builds' ? (
          <div key="page-apps-builds" className="animate-page-enter">
            <CatalogSection
              releases={filteredReleases}
              loading={loadingReleases}
              activeCategory={activeCategory}
              onSelectCategory={setActiveCategory}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              sortOrder={sortOrder}
              onSortChange={setSortOrder}
              onSelectRelease={(rel) => setSelectedRelease(rel)}
              onChangeImageRelease={(rel) => {
                setSelectedRelease(null);
                setEditingRelease(rel);
                setFocusCover(true);
                setUploadOpen(true);
              }}
              isOwner={isOwner}
              ownerEmail={user?.email || null}
              seeding={seeding}
              onSeedStarter={handleSeedStarterShowcase}
              onOpenUpload={() => {
                setEditingRelease(null);
                setFocusCover(false);
                setUploadOpen(true);
              }}
              onSignOut={signOutUser}
            />
            <DesktopInstallSection />
          </div>
        ) : (
          <div key="page-home" className="animate-page-enter">
            <FeaturedSpotlight
              onBrowseCatalog={() => navigateToPage('apps-builds', 'apps')}
              onOpenDiscoveryLab={() => navigateToPage('discovery-lab')}
              onOpenGame={(gameId, studioId) => openGamePage(gameId, studioId, false)}
              onQuickView={openQuickViewById}
              onDailyHubLoaded={setDailyHub}
            />
            <HomeHubDirectory onSelectPage={(page) => navigateToPage(page)} />
            <DesktopInstallSection />
          </div>
        )}
      </main>

      <footer className="relative z-10 border-t border-slate-200 dark:border-purple-300/[0.08] py-6 px-3 sm:px-6">
        <div className="mx-auto max-w-[1280px] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-500">
          <span>GAMER&apos;s PARADISE · Windows 64-Bit Gaming Hub</span>
          <span>News · Store Deals · Apps &amp; Builds</span>
        </div>
      </footer>

      <ReleaseDetailModal
        release={selectedRelease}
        isOwner={isOwner}
        deleting={deletingRelease}
        onClose={() => setSelectedRelease(null)}
        onEdit={(rel) => {
          setSelectedRelease(null);
          setEditingRelease(rel);
          setFocusCover(false);
          setUploadOpen(true);
        }}
        onChangeImage={(rel) => {
          setSelectedRelease(null);
          setEditingRelease(rel);
          setFocusCover(true);
          setUploadOpen(true);
        }}
        onDelete={handleDeleteRelease}
      />

      <UploadReleaseModal
        open={uploadOpen}
        editingRelease={editingRelease}
        focusCoverSection={focusCover}
        saving={savingRelease}
        onClose={() => {
          setUploadOpen(false);
          setEditingRelease(null);
          setFocusCover(false);
        }}
        onSubmit={handleSaveRelease}
      />

      <PcRigModal />
      <GpWrappedModal />
      <CompareDrawerDock />
      <CompareGamesDrawer onOpenGame={(game, studio) => openGamePage(game.id, studio.id, false)} />
      <WishlistBacklogDrawer onOpenGame={(game, studio) => openGamePage(game.id, studio.id, false)} />

      <QuickViewModal
        game={quickViewTarget?.game || null}
        studio={quickViewTarget?.studio || null}
        onClose={() => setQuickViewTarget(null)}
        onOpenFullPage={(game, studio) => openGamePage(game.id, studio.id, false)}
      />

      <CommandPaletteModal
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectGame={(game, studio) => openGamePage(game.id, studio.id, false)}
        onQuickViewGame={(game, studio) => setQuickViewTarget({ game, studio })}
        onSelectStudio={(studioId) => openStudioCatalogPage(studioId)}
        onNavigateSection={(sectionId) => handleNavigateSection(sectionId)}
      />

      <RemoveGameConfirmModal />

      <SquadVotingRoomModal
        roomId={activeSquadRoomId}
        onClose={closeSquadRoom}
        onOpenGame={(game, studio) => openGamePage(game.id, studio.id, false)}
      />

      {isOwner && (
        <OwnerCurationDrawer
          open={curationOpen}
          onClose={() => setCurationOpen(false)}
          onToast={showToast}
        />
      )}

      <FlyToWishlistOverlay />
      <OfflineIndicator />
      <AppUpdateBanner />

      {(toastMessage || catalogToast) && (
        <div
          role="status"
          className="animate-panel-pop fixed bottom-4 right-4 z-50 fluent-acrylic-elevated rounded-lg px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-white shadow-xl"
        >
          {toastMessage || catalogToast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <PreferencesProvider>
          <CatalogProvider>
            <CurationProvider>
              <GamerToolsProvider>
                <GamersParadiseShell />
              </GamerToolsProvider>
            </CurationProvider>
          </CatalogProvider>
        </PreferencesProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
