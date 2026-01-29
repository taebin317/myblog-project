import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, X } from 'lucide-react';
import { toast } from 'sonner';

const RECENT_SEARCHES_KEY = 'myblog_recent_searches';
const MAX_RECENT = 10;

function getRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function addRecentSearch(term: string) {
  const trimmed = term.trim();
  if (!trimmed) return;
  let list = getRecentSearches().filter((s) => s !== trimmed);
  list.unshift(trimmed);
  list = list.slice(0, MAX_RECENT);
  localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(list));
}

export function Navbar() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const recentSearches = getRecentSearches();
  const suggestions = searchInput.trim()
    ? recentSearches.filter((s) =>
        s.toLowerCase().includes(searchInput.trim().toLowerCase())
      )
    : recentSearches;
  const hasSuggestions = suggestions.length > 0;

  useEffect(() => {
    setSelectedIndex(-1);
  }, [searchInput, showSuggestions]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearch = (term?: string) => {
    const q = (term ?? searchInput).trim();
    if (!q) return;
    addRecentSearch(q);
    setShowSuggestions(false);
    setSearchInput('');
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || !hasSuggestions) {
      if (e.key === 'Enter') handleSearch();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => (i < suggestions.length - 1 ? i + 1 : i));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => (i > 0 ? i - 1 : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
        handleSearch(suggestions[selectedIndex]);
      } else {
        handleSearch();
      }
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      toast.success('로그아웃되었습니다.');
    } catch (error) {
      console.error('로그아웃 실패:', error);
      toast.error('로그아웃에 실패했습니다.');
    }
  };

  // 프로필 이미지 또는 닉네임 첫 글자
  const getProfileDisplay = () => {
    if (profile?.avatar_url) {
      return (
        <img
          src={profile.avatar_url}
          alt={profile.nickname}
          className="w-8 h-8 rounded-full object-cover"
        />
      );
    }
    
    const displayChar = profile?.nickname?.charAt(0) || user?.email?.charAt(0) || '?';
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
        <span className="text-sm font-semibold text-white">
          {displayChar.toUpperCase()}
        </span>
      </div>
    );
  };

  return (
    <nav className="border-b bg-white shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 gap-4">
          {/* 로고 */}
          <Link to="/" className="text-2xl font-bold text-gray-900 hover:text-gray-700 transition shrink-0">
            myblog
          </Link>

          {/* 검색창 */}
          <div ref={containerRef} className="flex-1 max-w-xl relative">
            <div className="relative flex items-center">
              <Search className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
              <Input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onFocus={() => setShowSuggestions(true)}
                onKeyDown={handleKeyDown}
                placeholder="검색어를 입력하세요"
                className="pl-9 pr-9 h-9"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="absolute right-2 p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                  aria-label="검색어 지우기"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            {showSuggestions && hasSuggestions && (
              <ul
                className="absolute top-full left-0 right-0 mt-1 py-1 bg-white border rounded-md shadow-lg z-50 max-h-60 overflow-auto"
                role="listbox"
              >
                <li className="px-3 py-1.5 text-xs text-muted-foreground border-b">
                  최근 검색어
                </li>
                {suggestions.map((s, i) => (
                  <li key={s}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={i === selectedIndex}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-muted focus:bg-muted outline-none ${
                        i === selectedIndex ? 'bg-muted' : ''
                      }`}
                      onClick={() => handleSearch(s)}
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 네비게이션 버튼 */}
          <div className="flex items-center gap-4 shrink-0">
            {user ? (
              <>
                <Link to="/write">
                  <Button variant="default" className="font-semibold">
                    ✏️ 글쓰기
                  </Button>
                </Link>
                <Link 
                  to="/mypage" 
                  className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition"
                >
                  {getProfileDisplay()}
                  <span className="text-sm font-medium text-gray-700">
                    {profile?.nickname || user.email}
                  </span>
                </Link>
                <Button variant="outline" onClick={handleSignOut}>
                  로그아웃
                </Button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="outline">로그인</Button>
                </Link>
                <Link to="/signup">
                  <Button variant="default">회원가입</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
