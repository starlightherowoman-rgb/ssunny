import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Building2,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  Menu,
  Phone,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { PostDetailModal } from './components/PostDetailModal';
import { FALLBACK_POSTS } from './data/fallbackPosts';
import type { AgencyProfile, BlogPostItem, BlogPostsResponse } from './types';

const HERO_IMAGE_URL = '/assets/aistudio/1785102407_QK8xztLg_e749060b59b97b85f9fff7e934d7811105790ae7_9cc9a4a5.jpg';
const OFFICE_IMAGE_URL = '/src/assets/images/warehouse_office_space_1796894944446.jpg';

const INITIAL_PROFILE: AgencyProfile = {
  blogId: 'kimpo_no1',
  blogUrl: 'https://blog.naver.com/kimpo_no1',
  name: '김포 경동미르웰공인중개사사무소',
  shortName: '경동미르웰공인중개사',
  ceo: '김선희',
  registrationNo: '41570-2024-00136',
  businessLicenseNo: '795-60-00698',
  address: '경기도 김포시 태장로 741, 1층 115호',
  addressDetail: '김포 한강신도시 장기동 경동미르웰시티 1층 115호',
  phone: '031-990-2424',
  mobile: '010-3980-8972',
  email: 'ssunny7844@naver.com',
  intro:
    '김포지식산업센터의 중심 경동미르웰부동산중개입니다. 장기동·구래동·한강신도시 일대 지식산업센터, 사무실, 드라이브인 창고, 상가 매매·임대 및 세안고 수익형 부동산을 현장 중심으로 정확하게 중개합니다.',
  coordinates: {
    lat: 37.6414499,
    lng: 126.6844685,
  },
  lastSyncedAt: '',
};

const CAPABILITIES = [
  {
    number: '01.',
    title: '김포 지식산업센터 매매 · 임대',
    description:
      '장기동 경동미르웰시티, 마스터비즈파크, 지타워, 구래동 일대 섹션 오피스부터 인테리어 완비 호실까지 업종과 예산에 맞춰 선별 안내합니다.',
  },
  {
    number: '02.',
    title: '드라이브인 창고 · 1층 핵심 상가',
    description:
      '호실 문 앞까지 차량 진입이 가능한 도어투도어 지하·지상 창고와 유동 인구가 검증된 단지 내 1층 상가 매물을 직접 현장 확인 후 중개합니다.',
  },
  {
    number: '03.',
    title: '세안고 수익형 투자 분석',
    description:
      '임차인 현황, 관리비 구조, 주변 임대 시세와 권리관계를 투명하게 검토하여 안정적인 월세 수익을 기대할 수 있는 실속 매물을 연결해 드립니다.',
  },
];

function formatSyncTime(isoString: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('ko-KR', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function BlogThumbnail({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
}: {
  src: string | null;
  alt: string;
  aspectClass?: string;
}) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`flex w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200 px-4 text-center text-slate-500 ${aspectClass}`}
      >
        <Building2 className="h-7 w-7 stroke-[1.5] text-slate-400" />
        <span className="line-clamp-1 max-w-xs text-xs font-medium text-slate-500">
          경동미르웰공인중개사사무소 매물 소식
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${aspectClass}`}
    />
  );
}

export default function App() {
  const [profile, setProfile] = useState<AgencyProfile>(INITIAL_PROFILE);
  const [posts, setPosts] = useState<BlogPostItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [loadingPosts, setLoadingPosts] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [postsError, setPostsError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>('전체');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activePost, setActivePost] = useState<BlogPostItem | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [copiedField, setCopiedField] = useState<'address' | 'reg' | 'sms' | null>(null);

  const [inquiryName, setInquiryName] = useState('');
  const [inquiryPhone, setInquiryPhone] = useState('');
  const [inquiryType, setInquiryType] = useState('매수·임차 상담');
  const [propertyTitle, setPropertyTitle] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [submittingInquiry, setSubmittingInquiry] = useState(false);
  const [inquiryFeedback, setInquiryFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [lastSmsPayload, setLastSmsPayload] = useState<{
    href: string;
    body: string;
    recipient: string;
    serverSmsDispatched: boolean;
  } | null>(null);

  const buildSmsHref = useCallback((recipient: string, body: string) => {
    const cleanPhone = recipient.replace(/[^\d]/g, '') || '01039808972';
    const isIos = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
    const separator = isIos ? '&' : '?';
    return `sms:${cleanPhone}${separator}body=${encodeURIComponent(body)}`;
  }, []);

  const loadAgencyProfile = useCallback(async () => {
    try {
      const response = await fetch('/api/agency-profile');
      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('application/json')) return;
      const data = (await response.json()) as AgencyProfile;
      if (data && data.name) {
        setProfile(data);
      }
    } catch {
      // Fallback to verified INITIAL_PROFILE
    }
  }, []);

  const fetchViaRss2Json = useCallback(async (): Promise<BlogPostsResponse | null> => {
    try {
      const rssUrl = encodeURIComponent('https://rss.blog.naver.com/kimpo_no1.xml');
      const res = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${rssUrl}`, {
        cache: 'no-store',
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) return null;
      const data = (await res.json()) as {
        status?: string;
        items?: Array<{
          title?: string;
          link?: string;
          guid?: string;
          pubDate?: string;
          description?: string;
          content?: string;
          thumbnail?: string;
          categories?: string[];
        }>;
      };
      if (data.status !== 'ok' || !Array.isArray(data.items) || data.items.length === 0) {
        return null;
      }

      const mapped: BlogPostItem[] = data.items.map((item, idx) => {
        const rawLink = item.link || 'https://blog.naver.com/kimpo_no1';
        const logMatch = (item.guid || rawLink).match(/kimpo_no1\/(\d+)/);
        const id = logMatch?.[1] || `rss-${idx}`;
        const cleanLink = logMatch?.[1]
          ? `https://blog.naver.com/kimpo_no1/${logMatch[1]}`
          : rawLink;

        const rawHtml = item.description || item.content || '';
        const imgMatch = rawHtml.match(/<img[^>]+src=["']([^"']+)["']/i);
        const thumbnail = item.thumbnail || imgMatch?.[1] || null;
        const summaryText = rawHtml
          .replace(/<img[^>]*>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/[━─═✨✔▶■◆●★☆]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        const summary =
          summaryText.length > 185 ? `${summaryText.slice(0, 182).trim()}...` : summaryText;

        const parsedDate = item.pubDate ? new Date(item.pubDate.replace(' ', 'T') + '+09:00') : null;
        const formattedDate =
          parsedDate && !Number.isNaN(parsedDate.getTime())
            ? `${parsedDate.getFullYear()}.${String(parsedDate.getMonth() + 1).padStart(2, '0')}.${String(parsedDate.getDate()).padStart(2, '0')}`
            : (item.pubDate || '').slice(0, 10).replace(/-/g, '.');

        return {
          id,
          title: item.title || '제목 없음',
          link: cleanLink,
          category: item.categories?.[0] || '블로그 소식',
          summary,
          thumbnail,
          pubDate: item.pubDate || '',
          formattedDate,
          tags: (item.categories || []).slice(0, 6),
        };
      });

      return {
        posts: mapped,
        categories: Array.from(new Set(mapped.map((p) => p.category).filter(Boolean))),
        syncedAt: new Date().toISOString(),
        sourceUrl: 'https://blog.naver.com/kimpo_no1',
      };
    } catch {
      return null;
    }
  }, []);

  const loadBlogPosts = useCallback(
    async (forceRefresh = false, silent = false): Promise<boolean> => {
      if (forceRefresh && !silent) {
        setRefreshing(true);
      } else if (!silent) {
        setLoadingPosts(true);
      }
      if (!silent) {
        setPostsError(null);
      }

      let supportsSse = false;

      try {
        const endpoint = forceRefresh ? '/api/blog-posts?refresh=true' : '/api/blog-posts';
        const response = await fetch(endpoint, { cache: 'no-store' });
        const contentType = response.headers.get('content-type') || '';

        if (response.ok && contentType.includes('application/json')) {
          supportsSse = response.headers.get('X-Blog-Stream') === 'sse';
          const data = (await response.json()) as BlogPostsResponse;
          if (Array.isArray(data.posts) && data.posts.length > 0) {
            setPosts(data.posts);
            setCategories(data.categories || []);
            setSyncedAt(data.syncedAt);
            return supportsSse;
          }
        }

        // Static-host fallback (e.g., Netlify static drop without serverless functions)
        const rssFallback = await fetchViaRss2Json();
        if (rssFallback && rssFallback.posts.length > 0) {
          setPosts(rssFallback.posts);
          setCategories(rssFallback.categories);
          setSyncedAt(rssFallback.syncedAt);
          return false;
        }

        // Final bundled safety snapshot so UI never fails with JSON/404 errors
        setPosts((prev) => (prev.length > 0 ? prev : FALLBACK_POSTS));
        setCategories((prev) =>
          prev.length > 0
            ? prev
            : Array.from(new Set(FALLBACK_POSTS.map((p) => p.category))),
        );
        setSyncedAt((prev) => prev || new Date().toISOString());
        return false;
      } catch {
        const rssFallback = await fetchViaRss2Json();
        if (rssFallback && rssFallback.posts.length > 0) {
          setPosts(rssFallback.posts);
          setCategories(rssFallback.categories);
          setSyncedAt(rssFallback.syncedAt);
          return false;
        }

        setPosts((prev) => (prev.length > 0 ? prev : FALLBACK_POSTS));
        setCategories((prev) =>
          prev.length > 0
            ? prev
            : Array.from(new Set(FALLBACK_POSTS.map((p) => p.category))),
        );
        return false;
      } finally {
        if (!silent) {
          setLoadingPosts(false);
          setRefreshing(false);
        }
      }
    },
    [fetchViaRss2Json],
  );

  useEffect(() => {
    let eventSource: EventSource | null = null;
    let isMounted = true;

    loadAgencyProfile();
    loadBlogPosts(false).then((supportsSse) => {
      if (!isMounted || !supportsSse) return;
      eventSource = new EventSource('/api/blog-stream');
      eventSource.addEventListener('posts-updated', (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data) as BlogPostsResponse;
          if (Array.isArray(data.posts)) {
            setPosts(data.posts);
            setCategories(data.categories || []);
            setSyncedAt(data.syncedAt);
            setPostsError(null);
          }
        } catch {
          // Ignore malformed SSE payload
        }
      });
    });

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadBlogPosts(false, true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const fallbackInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadBlogPosts(false, true);
      }
    }, 60 * 1000);

    return () => {
      isMounted = false;
      eventSource?.close();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(fallbackInterval);
    };
  }, [loadAgencyProfile, loadBlogPosts]);

  useEffect(() => {
    if (posts.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const targetPostId = params.get('post');
    if (!targetPostId) return;
    const matched = posts.find((item) => item.id === targetPostId);
    if (matched) {
      setActivePost(matched);
    }
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      const matchesCategory =
        selectedCategory === '전체' || post.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!query) return true;
      return (
        post.title.toLowerCase().includes(query) ||
        post.summary.toLowerCase().includes(query) ||
        post.tags.some((tag) => tag.toLowerCase().includes(query))
      );
    });
  }, [posts, selectedCategory, searchQuery]);

  const visiblePosts = filteredPosts.slice(0, 9);
  const hasMorePosts = filteredPosts.length > visiblePosts.length;

  const handleCopy = async (text: string, field: 'address' | 'reg' | 'sms') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 2200);
    } catch {
      setCopiedField(null);
    }
  };

  const handleSelectPostForInquiry = (title: string) => {
    setPropertyTitle(title);
    setInquiryType('매수·임차 상담');
    setInquiryFeedback(null);
    setLastSmsPayload(null);
    const target = document.getElementById('contact');
    target?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleInquirySubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setInquiryFeedback(null);
    setLastSmsPayload(null);

    const trimmedName = inquiryName.trim();
    const trimmedPhone = inquiryPhone.trim();
    const trimmedMessage = inquiryMessage.trim();
    const trimmedProperty = propertyTitle.trim();

    if (trimmedName.length < 2) {
      setInquiryFeedback({ type: 'error', text: '성함을 2자 이상 입력해 주세요.' });
      return;
    }
    const phoneDigits = trimmedPhone.replace(/[^\d]/g, '');
    if (phoneDigits.length < 9 || phoneDigits.length > 12) {
      setInquiryFeedback({
        type: 'error',
        text: '연락 가능한 전화번호를 정확히 입력해 주세요.',
      });
      return;
    }
    if (trimmedMessage.length < 5) {
      setInquiryFeedback({
        type: 'error',
        text: '문의 내용을 5자 이상 간단히 작성해 주세요.',
      });
      return;
    }

    setSubmittingInquiry(true);

    const defaultRecipient = profile.mobile || '010-3980-8972';
    const defaultSmsBody = [
      '[경동미르웰부동산 상담문의]',
      `구분: ${inquiryType}`,
      `성함: ${trimmedName}`,
      `연락처: ${trimmedPhone}`,
      trimmedProperty ? `관심매물: ${trimmedProperty}` : '',
      `내용: ${trimmedMessage}`,
    ]
      .filter(Boolean)
      .join('\n');

    let recipient = defaultRecipient;
    let smsBody = defaultSmsBody;
    let serverSmsDispatched = false;
    let confirmationText = `${defaultRecipient} 번호로 문자 전송 창이 열립니다. PC 환경에서는 아래 버튼이나 내용 복사를 이용해 주세요.`;

    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          phone: trimmedPhone,
          inquiryType,
          propertyTitle: trimmedProperty,
          message: trimmedMessage,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await response.json()) as {
          ok?: boolean;
          error?: string;
          smsRecipient?: string;
          smsBody?: string;
          serverSmsDispatched?: boolean;
          confirmationMessage?: string;
        };

        if (!response.ok || !data.ok) {
          setInquiryFeedback({
            type: 'error',
            text: data.error || '입력 내용을 다시 확인해 주세요.',
          });
          return;
        }

        recipient = data.smsRecipient || defaultRecipient;
        smsBody = data.smsBody || defaultSmsBody;
        serverSmsDispatched = Boolean(data.serverSmsDispatched);
        confirmationText = data.confirmationMessage || confirmationText;
      }
    } catch {
      // Static hosting without /api/inquiries continues seamlessly with client-side SMS launch
    } finally {
      setSubmittingInquiry(false);
    }

    const smsHref = buildSmsHref(recipient, smsBody);

    setLastSmsPayload({
      href: smsHref,
      body: smsBody,
      recipient,
      serverSmsDispatched,
    });

    setInquiryFeedback({
      type: 'success',
      text: confirmationText,
    });

    if (!serverSmsDispatched) {
      const link = document.createElement('a');
      link.href = smsHref;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }

    setInquiryName('');
    setInquiryPhone('');
    setPropertyTitle('');
    setInquiryMessage('');
  };

  const naverMapSearchUrl = `https://map.naver.com/p/search/${encodeURIComponent(
    '경기도 김포시 태장로 741 경동미르웰시티',
  )}`;
  const kakaoMapUrl = `https://map.kakao.com/link/map/${encodeURIComponent(
    profile.name,
  )},${profile.coordinates.lat},${profile.coordinates.lng}`;

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#0F172A]">
      {/* Top Bar Contract: 3 zones (Wordmark — 4 Nav Links — 1 Primary Action) */}
      <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="text-base font-bold tracking-tight text-[#0F233C] sm:text-lg whitespace-nowrap shrink-0"
          >
            {profile.shortName}
          </a>

          <nav
            aria-label="주요 메뉴"
            className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex"
          >
            <a
              href="#about"
              className="transition-colors hover:text-[#0F233C] hover:underline hover:underline-offset-8 whitespace-nowrap shrink-0"
            >
              사무소 소개
            </a>
            <a
              href="#blog-feed"
              className="transition-colors hover:text-[#0F233C] hover:underline hover:underline-offset-8 whitespace-nowrap shrink-0"
            >
              블로그 매물소식
            </a>
            <a
              href="#location"
              className="transition-colors hover:text-[#0F233C] hover:underline hover:underline-offset-8 whitespace-nowrap shrink-0"
            >
              오시는 길
            </a>
            <a
              href="#contact"
              className="transition-colors hover:text-[#0F233C] hover:underline hover:underline-offset-8 whitespace-nowrap shrink-0"
            >
              매물 문의
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`tel:${profile.phone.replace(/[^\d]/g, '')}`}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0F233C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#193558] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F233C] sm:text-sm whitespace-nowrap shrink-0"
            >
              <Phone className="h-3.5 w-3.5" />
              <span className="font-tabular">{profile.phone}</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? '메뉴 닫기' : '메뉴 열기'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-50 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="모바일 메뉴"
            className="border-t border-slate-200 bg-white px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              <a
                href="#about"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                사무소 소개
              </a>
              <a
                href="#blog-feed"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                블로그 매물소식
              </a>
              <a
                href="#location"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                오시는 길
              </a>
              <a
                href="#contact"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                매물 문의
              </a>
            </div>
          </nav>
        )}
      </header>

      <main id="top">
        {/* Hero Split Section */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
            <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
              <div className="flex flex-col justify-between lg:col-span-6">
                <div>
                  <p className="text-xs font-medium tracking-wide text-[#9A6B2F] sm:text-sm">
                    김포 한강신도시 장기동 · 경동미르웰시티 1층 115호
                  </p>
                  <h1 className="mt-3 tracking-tight text-[#0F233C]">
                    <span className="block text-base font-semibold text-slate-600 sm:text-lg">
                      김포 지식산업센터의 중심
                    </span>
                    <span className="mt-1.5 block text-[clamp(1.85rem,3.3vw,2.75rem)] font-bold leading-[1.18]">
                      경동미르웰공인중개사사무소
                    </span>
                  </h1>
                  <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-slate-600 sm:text-base">
                    {profile.intro}
                  </p>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href="#blog-feed"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#0F233C] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#193558] whitespace-nowrap"
                  >
                    <span>블로그 최신 매물 보기</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                  <a
                    href="#contact"
                    className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    상담 및 매물 접수
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <img
                    src={HERO_IMAGE_URL}
                    alt="김포 장기동 경동미르웰시티 지식산업센터 외관 전경"
                    className="aspect-[16/10] w-full object-cover object-center lg:aspect-auto lg:h-full"
                  />
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Mandatory Brokerage Credential Strip */}
            <div className="mt-10 grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-[#F8F9FA] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
              <div className="p-5">
                <p className="text-xs font-medium text-slate-500">상호 · 대표 공인중개사</p>
                <p className="mt-1.5 text-sm font-bold text-slate-900">{profile.name}</p>
                <p className="mt-1 text-xs text-slate-600">대표 {profile.ceo}</p>
              </div>

              <div className="p-5 sm:border-t sm:border-slate-200 lg:border-t-0">
                <p className="text-xs font-medium text-slate-500">중개사무소 등록번호</p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="font-tabular text-sm font-bold text-slate-900">
                    {profile.registrationNo}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(profile.registrationNo, 'reg')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-[#0F233C] whitespace-nowrap"
                  >
                    {copiedField === 'reg' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                        <span className="text-emerald-700">복사됨</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>복사</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-1 font-tabular text-xs text-slate-600">
                  사업자번호 {profile.businessLicenseNo}
                </p>
              </div>

              <div className="p-5 sm:border-t sm:border-slate-200 lg:border-t-0">
                <p className="text-xs font-medium text-slate-500">사무소 위치</p>
                <p className="mt-1.5 text-sm font-bold text-slate-900">{profile.address}</p>
                <button
                  type="button"
                  onClick={() => handleCopy(profile.address, 'address')}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#0F233C] transition-colors hover:underline"
                >
                  {copiedField === 'address' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      <span className="text-emerald-700">주소가 복사되었습니다</span>
                    </>
                  ) : (
                    <>
                      <MapPin className="h-3.5 w-3.5" />
                      <span>주소 복사하기</span>
                    </>
                  )}
                </button>
              </div>

              <div className="p-5 sm:border-t sm:border-slate-200 lg:border-t-0">
                <p className="text-xs font-medium text-slate-500">대표 전화 · 직통 상담</p>
                <a
                  href={`tel:${profile.phone.replace(/[^\d]/g, '')}`}
                  className="font-tabular mt-1.5 block text-sm font-bold text-[#0F233C] hover:underline"
                >
                  {profile.phone}
                </a>
                <a
                  href={`tel:${profile.mobile.replace(/[^\d]/g, '')}`}
                  className="font-tabular mt-1 block text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  휴대전화 {profile.mobile}
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Live Naver Blog Integration Feed */}
        <section id="blog-feed" className="py-14 sm:py-18">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  네이버 블로그 실시간 RSS 연동 · {profile.blogUrl.replace('https://', '')}
                </p>
                <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  최신 블로그 매물 · 현장 소식
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  네이버 블로그에 새로운 매물이나 부동산 소식을 등록하면 홈페이지에 자동으로 연동되어 노출됩니다.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {syncedAt && (
                  <span className="font-tabular text-xs text-slate-500">
                    최근 동기화 {formatSyncTime(syncedAt)}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => loadBlogPosts(true)}
                  disabled={refreshing}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>{refreshing ? '동기화 중...' : '최신 글 새로고침'}</span>
                </button>
                <a
                  href={profile.blogUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0F233C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#193558] whitespace-nowrap"
                >
                  <span>블로그 전체 보기</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            {/* Filter & Search Toolbar */}
            <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div
                role="tablist"
                aria-label="블로그 카테고리 필터"
                className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-200/70 p-1"
              >
                {['전체', ...categories].map((category) => {
                  const isActive = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSelectedCategory(category)}
                      className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-white text-[#0F233C] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full lg:w-72">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="지역, 건물명, 평형 검색"
                  aria-label="매물 게시글 검색"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F233C] focus:outline-none"
                />
              </div>
            </div>

            {postsError && (
              <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center">
                <span>{postsError}</span>
                <button
                  type="button"
                  onClick={() => loadBlogPosts(true)}
                  className="text-xs font-semibold underline underline-offset-4 whitespace-nowrap"
                >
                  다시 시도
                </button>
              </div>
            )}

            {/* Loading State */}
            {loadingPosts && (
              <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                  >
                    <div className="aspect-[4/3] animate-pulse bg-slate-200" />
                    <div className="space-y-3 p-5">
                      <div className="h-3 w-1/3 animate-pulse rounded bg-slate-200" />
                      <div className="h-5 w-full animate-pulse rounded bg-slate-200" />
                      <div className="h-4 w-4/5 animate-pulse rounded bg-slate-200" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Empty State */}
            {!loadingPosts && filteredPosts.length === 0 && (
              <div className="mt-8 rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
                <p className="text-base font-semibold text-slate-900">
                  조건에 맞는 블로그 글이 없습니다.
                </p>
                <p className="mt-1.5 text-sm text-slate-500">
                  검색어나 카테고리 필터를 초기화하시면 전체 매물 소식을 보실 수 있습니다.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('전체');
                    setSearchQuery('');
                  }}
                  className="mt-5 inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  필터 초기화
                </button>
              </div>
            )}

            {/* 3x3 Blog Post Grid (Up to 9 posts) */}
            {!loadingPosts && visiblePosts.length > 0 && (
              <div className="mt-8 space-y-6">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {visiblePosts.map((post, index) => (
                    <article
                      key={post.id}
                      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300"
                    >
                      <button
                        type="button"
                        onClick={() => setActivePost(post)}
                        className="block overflow-hidden text-left"
                      >
                        <BlogThumbnail
                          src={post.thumbnail}
                          alt={post.title}
                          aspectClass="aspect-[4/3]"
                        />
                      </button>

                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            {index === 0 && (
                              <>
                                <span className="font-semibold text-[#9A6B2F] shrink-0">
                                  최신
                                </span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span className="truncate font-medium text-[#0F233C]">
                              {post.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-tabular shrink-0">{post.formattedDate}</span>
                          </div>

                          <h3 className="mt-2.5 line-clamp-2 text-base font-bold leading-snug text-slate-900">
                            <button
                              type="button"
                              onClick={() => setActivePost(post)}
                              className="text-left transition-colors hover:text-[#0F233C]"
                            >
                              {post.title}
                            </button>
                          </h3>

                          <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-slate-600">
                            {post.summary}
                          </p>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => setActivePost(post)}
                            className="text-[#0F233C] hover:underline"
                          >
                            상세 보기
                          </button>
                          <a
                            href={post.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900"
                          >
                            <span>원문</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                {hasMorePosts && (
                  <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-xs text-slate-600 sm:flex-row">
                    <span>
                      최신 글 <span className="font-tabular font-semibold text-slate-900">9</span>건이 표시되고 있습니다. 전체{' '}
                      <span className="font-tabular font-semibold text-slate-900">
                        {filteredPosts.length}
                      </span>
                      건의 글은 네이버 블로그에서 확인하실 수 있습니다.
                    </span>
                    <a
                      href={profile.blogUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-[#0F233C] hover:underline whitespace-nowrap"
                    >
                      <span>네이버 블로그에서 더 보기</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Brokerage Introduction & Specialties */}
        <section id="about" className="border-y border-slate-200 bg-white py-14 sm:py-18">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-5">
                <div className="h-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <img
                    src={OFFICE_IMAGE_URL}
                    alt="김포 지식산업센터 쇼룸 및 호수 전망 오피스 공간"
                    className="aspect-[4/3] w-full object-cover lg:aspect-auto lg:h-full"
                  />
                </div>
              </div>

              <div className="flex flex-col justify-between lg:col-span-7">
                <div>
                  <p className="text-xs font-medium text-[#9A6B2F] sm:text-sm">
                    부동산 소개 · 전문 중개 분야
                  </p>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                    현장에서 답을 찾는 김포 상업·산업용 부동산 파트너
                  </h2>
                  <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
                    경동미르웰시티 1층에 자리한 상주 공인중개사사무소로서, 김포 한강신도시(장기동·구래동·운양동·마산동) 지식산업센터와 상가의 실거래 흐름 및 공실 현황을 가장 가까이에서 파악하고 있습니다.
                  </p>
                </div>

                <div className="mt-8 divide-y divide-slate-200 border-t border-slate-200">
                  {CAPABILITIES.map((item) => (
                    <div key={item.number} className="py-5 first:pt-5 last:pb-0">
                      <h3 className="text-base font-bold text-slate-900">
                        <span className="font-tabular mr-2 text-[#9A6B2F]">{item.number}</span>
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        {item.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Location & Contact Inquiry Section */}
        <section className="py-14 sm:py-18">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Location Card */}
              <div id="location" className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-5">
                <div>
                  <p className="text-xs font-medium text-slate-500">오시는 길 · 위치 안내</p>
                  <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
                    방문 및 전화 상담 안내
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    건물 내 방문객 주차가 편리하며, 방문 전 미리 전화 주시면 원하시는 조건의 매물 브리핑 자료와 현장 투어 일정을 준비해 드립니다.
                  </p>

                  <dl className="mt-6 space-y-4 border-t border-slate-200 pt-6 text-sm">
                    <div>
                      <dt className="text-xs font-medium text-slate-500">도로명 주소</dt>
                      <dd className="mt-1 font-semibold text-slate-900">{profile.address}</dd>
                      <dd className="mt-0.5 text-xs text-slate-500">{profile.addressDetail}</dd>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <dt className="text-xs font-medium text-slate-500">대표 전화</dt>
                        <dd className="mt-1">
                          <a
                            href={`tel:${profile.phone.replace(/[^\d]/g, '')}`}
                            className="font-tabular font-semibold text-[#0F233C] hover:underline"
                          >
                            {profile.phone}
                          </a>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-slate-500">직통 휴대전화</dt>
                        <dd className="mt-1">
                          <a
                            href={`tel:${profile.mobile.replace(/[^\d]/g, '')}`}
                            className="font-tabular font-semibold text-slate-900 hover:underline"
                          >
                            {profile.mobile}
                          </a>
                        </dd>
                      </div>
                    </div>

                    <div>
                      <dt className="text-xs font-medium text-slate-500">대표자 · 등록정보</dt>
                      <dd className="mt-1 text-slate-800">
                        대표 {profile.ceo} · 등록번호{' '}
                        <span className="font-tabular font-medium">{profile.registrationNo}</span>
                      </dd>
                    </div>

                    <div>
                      <dt className="text-xs font-medium text-slate-500">이메일</dt>
                      <dd className="mt-1 font-tabular text-slate-700">{profile.email}</dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-2.5 border-t border-slate-200 pt-6 sm:grid-cols-2">
                  <a
                    href={naverMapSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    <span>네이버 지도 열기</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={kakaoMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    <span>카카오맵 열기</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              {/* Inquiry Form */}
              <div id="contact" className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7">
                <p className="text-xs font-medium text-slate-500">간편 상담 예약</p>
                <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
                  매물 문의 · 매도/임대 접수
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  찾으시는 평형, 희망 보증금·월세, 또는 내놓으실 매물 정보를 남겨주시면 확인 후 연락드리겠습니다.
                </p>

                <form onSubmit={handleInquirySubmit} className="mt-6 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="inquiry-name" className="block text-xs font-semibold text-slate-700">
                        성함 또는 업체명
                      </label>
                      <input
                        id="inquiry-name"
                        type="text"
                        required
                        value={inquiryName}
                        onChange={(event) => setInquiryName(event.target.value)}
                        placeholder="예: 홍길동"
                        className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F233C] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="inquiry-phone" className="block text-xs font-semibold text-slate-700">
                        연락처
                      </label>
                      <input
                        id="inquiry-phone"
                        type="tel"
                        required
                        value={inquiryPhone}
                        onChange={(event) => setInquiryPhone(event.target.value)}
                        placeholder="예: 010-1234-5678"
                        className="font-tabular mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F233C] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="inquiry-type" className="block text-xs font-semibold text-slate-700">
                        상담 유형
                      </label>
                      <select
                        id="inquiry-type"
                        value={inquiryType}
                        onChange={(event) => setInquiryType(event.target.value)}
                        className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#0F233C] focus:outline-none"
                      >
                        <option value="매수·임차 상담">매수 · 임차 상담</option>
                        <option value="매도·임대 매물 접수">매도 · 임대 매물 접수</option>
                        <option value="지식산업센터 투자 상담">지식산업센터 투자 상담</option>
                        <option value="방문 투어 예약">현장 방문 투어 예약</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="inquiry-property" className="block text-xs font-semibold text-slate-700">
                        관심 건물 / 매물명 (선택)
                      </label>
                      <input
                        id="inquiry-property"
                        type="text"
                        value={propertyTitle}
                        onChange={(event) => setPropertyTitle(event.target.value)}
                        placeholder="예: 경동미르웰시티 17평 사무실"
                        className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F233C] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="inquiry-message" className="block text-xs font-semibold text-slate-700">
                      문의 내용
                    </label>
                    <textarea
                      id="inquiry-message"
                      rows={4}
                      required
                      value={inquiryMessage}
                      onChange={(event) => setInquiryMessage(event.target.value)}
                      placeholder="희망 입주 시기, 필요 면적, 예산 또는 매물 접수 내용을 간단히 적어주세요."
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#0F233C] focus:outline-none"
                    />
                  </div>

                  {inquiryFeedback && (
                    <div
                      role="status"
                      className={`rounded-lg border px-4 py-3.5 text-sm ${
                        inquiryFeedback.type === 'success'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                          : 'border-rose-200 bg-rose-50 text-rose-900'
                      }`}
                    >
                      <p className="font-medium">{inquiryFeedback.text}</p>

                      {inquiryFeedback.type === 'success' && lastSmsPayload && (
                        <div className="mt-3 border-t border-emerald-200/80 pt-3">
                          <pre className="whitespace-pre-wrap rounded-md border border-emerald-200/70 bg-white/80 p-3 text-xs leading-relaxed text-slate-700">
                            {lastSmsPayload.body}
                          </pre>
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <a
                              href={lastSmsPayload.href}
                              className="inline-flex h-9 items-center justify-center rounded-md bg-[#0F233C] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#193558] whitespace-nowrap"
                            >
                              {lastSmsPayload.recipient} 문자 앱 열기
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopy(lastSmsPayload.body, 'sms')}
                              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-emerald-300 bg-white px-3.5 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100/60 whitespace-nowrap"
                            >
                              {copiedField === 'sms' ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  <span>문자 내용 복사됨</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>문자 내용 복사</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-col items-start justify-between gap-3 pt-2 sm:flex-row sm:items-center">
                    <span className="text-xs text-slate-500">
                      전송 시 <span className="font-tabular font-semibold text-slate-700">{profile.mobile}</span> 문자 발송으로 연결됩니다.
                    </span>
                    <button
                      type="submit"
                      disabled={submittingInquiry}
                      className="inline-flex h-11 items-center justify-center rounded-lg bg-[#0F233C] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#193558] disabled:opacity-60 whitespace-nowrap"
                    >
                      {submittingInquiry ? '전송 준비 중...' : '상담 문의 보내기'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Legal Disclosure Footer */}
      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
            <div className="space-y-2">
              <p className="text-base font-bold text-[#0F233C]">{profile.name}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs leading-relaxed text-slate-600">
                <span>대표자: {profile.ceo}</span>
                <span className="font-tabular">중개사무소 등록번호: {profile.registrationNo}</span>
                <span className="font-tabular">사업자등록번호: {profile.businessLicenseNo}</span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs leading-relaxed text-slate-600">
                <span>소재지: {profile.address}</span>
                <span className="font-tabular">
                  전화: {profile.phone} / {profile.mobile}
                </span>
                <span className="font-tabular">이메일: {profile.email}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
              <a href="#about" className="hover:text-[#0F233C]">
                사무소 소개
              </a>
              <a href="#blog-feed" className="hover:text-[#0F233C]">
                블로그 매물소식
              </a>
              <a href="#location" className="hover:text-[#0F233C]">
                오시는 길
              </a>
              <a
                href={profile.blogUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#0F233C] hover:underline"
              >
                <span>네이버 블로그</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-100 pt-5 text-xs text-slate-400">
            © {new Date().getFullYear()} {profile.name}. All rights reserved.
          </div>
        </div>
      </footer>

      <PostDetailModal
        post={activePost}
        phone={profile.phone}
        onClose={() => setActivePost(null)}
        onInquire={handleSelectPostForInquiry}
      />
    </div>
  );
}
