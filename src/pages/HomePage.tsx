import { useEffect, useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { useAuth } from '@/contexts/AuthContext';
import type { Post, Profile } from '@/types';

interface PostWithStats extends Post {
  author?: Profile;
  likes_count: number;
  comments_count: number;
}

type SortOption = 'latest' | 'popular';

const POSTS_PER_PAGE = 12;

// 그라데이션 배경 배열
const gradients = [
  'from-pink-500 via-purple-500 to-indigo-500',
  'from-blue-500 via-cyan-500 to-teal-500',
  'from-orange-500 via-red-500 to-pink-500',
  'from-green-500 via-emerald-500 to-teal-500',
  'from-violet-500 via-purple-500 to-fuchsia-500',
  'from-yellow-500 via-orange-500 to-red-500',
];

export function HomePage() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<PostWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [sortBy, setSortBy] = useState<SortOption>('latest');
  const [page, setPage] = useState(0);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  // 날짜 포맷 함수
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) return '방금 전';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}분 전`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}시간 전`;
    if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)}일 전`;
    if (diffInSeconds < 31536000) return `${Math.floor(diffInSeconds / 2592000)}개월 전`;
    return `${Math.floor(diffInSeconds / 31536000)}년 전`;
  };

  // 게시글 가져오기
  const fetchPosts = async (pageNum: number, sort: SortOption, append = false) => {
    try {
      if (!append) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      const from = pageNum * POSTS_PER_PAGE;
      const to = from + POSTS_PER_PAGE - 1;

      // 게시글과 작성자 정보, 통계 가져오기
      let query = supabase
        .from('posts')
        .select(`
          *,
          author:profiles!posts_author_id_fkey(id, nickname, avatar_url, email)
        `)
        .eq('is_public', true)
        .range(from, to);

      if (sort === 'latest') {
        query = query.order('created_at', { ascending: false });
      }

      const { data: postsData, error } = await query;

      if (error) throw error;

      // 각 게시글의 좋아요 수와 댓글 수 가져오기
      const postsWithStats = await Promise.all(
        (postsData || []).map(async (post) => {
          const [likesResult, commentsResult] = await Promise.all([
            supabase.from('likes').select('id', { count: 'exact', head: true }).eq('post_id', post.id),
            supabase.from('comments').select('id', { count: 'exact', head: true }).eq('post_id', post.id),
          ]);

          return {
            ...post,
            likes_count: likesResult.count || 0,
            comments_count: commentsResult.count || 0,
          };
        })
      );

      // 인기순 정렬 (좋아요 + 댓글 많은 순)
      if (sort === 'popular') {
        postsWithStats.sort((a, b) => {
          const scoreA = a.likes_count + a.comments_count;
          const scoreB = b.likes_count + b.comments_count;
          return scoreB - scoreA;
        });
      }

      if (append) {
        setPosts(prev => [...prev, ...postsWithStats]);
      } else {
        setPosts(postsWithStats);
      }

      setHasMore(postsWithStats.length === POSTS_PER_PAGE);
    } catch (error) {
      console.error('게시글 불러오기 실패:', error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // 초기 로드
  useEffect(() => {
    setPage(0);
    fetchPosts(0, sortBy, false);
  }, [sortBy]);

  // 무한 스크롤 설정
  const handleObserver = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const target = entries[0];
      if (target.isIntersecting && hasMore && !loadingMore && !loading) {
        const nextPage = page + 1;
        setPage(nextPage);
        fetchPosts(nextPage, sortBy, true);
      }
    },
    [hasMore, loadingMore, loading, page, sortBy]
  );

  useEffect(() => {
    const option = {
      root: null,
      rootMargin: '20px',
      threshold: 0,
    };

    observerRef.current = new IntersectionObserver(handleObserver, option);

    if (loadMoreRef.current) {
      observerRef.current.observe(loadMoreRef.current);
    }

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, [handleObserver]);

  // 스켈레톤 카드
  const SkeletonCard = () => (
    <div className="bg-white rounded-xl shadow-sm border overflow-hidden animate-pulse">
      <div className="h-48 bg-gray-200" />
      <div className="p-5">
        <div className="h-6 bg-gray-200 rounded mb-3 w-3/4" />
        <div className="h-4 bg-gray-200 rounded mb-2" />
        <div className="h-4 bg-gray-200 rounded mb-4 w-5/6" />
        <div className="flex gap-2 mb-4">
          <div className="h-6 bg-gray-200 rounded-full w-16" />
          <div className="h-6 bg-gray-200 rounded-full w-20" />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gray-200 rounded-full" />
            <div className="h-4 bg-gray-200 rounded w-20" />
          </div>
          <div className="h-4 bg-gray-200 rounded w-16" />
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 py-8">
        <div className="max-w-7xl mx-auto px-4">
          <div className="mb-8">
            <div className="h-10 bg-gray-200 rounded w-48 animate-pulse" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 py-8">
      <div className="max-w-7xl mx-auto px-4">
        {/* 헤더 */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">📚 블로그</h1>
              <p className="text-gray-600">다양한 이야기를 만나보세요</p>
            </div>

            {/* 정렬 옵션 */}
            <div className="flex gap-2">
              <Button
                variant={sortBy === 'latest' ? 'default' : 'outline'}
                onClick={() => setSortBy('latest')}
                className="px-4"
              >
                🆕 최신순
              </Button>
              <Button
                variant={sortBy === 'popular' ? 'default' : 'outline'}
                onClick={() => setSortBy('popular')}
                className="px-4"
              >
                🔥 인기순
              </Button>
            </div>
          </div>
        </div>

        {/* 게시글 카드 그리드 */}
        {posts.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl shadow-sm">
            <div className="text-6xl mb-4">📝</div>
            <p className="text-gray-500 mb-6 text-lg">아직 게시글이 없습니다.</p>
            {user && (
              <Link to="/write">
                <Button size="lg" className="px-8">
                  첫 게시글 작성하기
                </Button>
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {posts.map((post, index) => (
                <Link
                  key={post.id}
                  to={`/post/${post.id}`}
                  className="group bg-white rounded-xl shadow-sm border hover:shadow-xl transition-all duration-300 overflow-hidden hover:-translate-y-1"
                >
                  {/* 대표 이미지 또는 그라데이션 */}
                  {post.thumbnail_url ? (
                    <div className="h-48 bg-gray-100 relative overflow-hidden">
                      <img
                        src={post.thumbnail_url}
                        alt={post.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/10 group-hover:bg-black/20 transition-colors" />
                      <div className="absolute bottom-4 left-4 right-4">
                        <div className="flex items-center gap-2 text-white/90 text-sm drop-shadow">
                          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                            <path
                              fillRule="evenodd"
                              d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"
                              clipRule="evenodd"
                            />
                          </svg>
                          <span>{post.view_count}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`h-48 bg-gradient-to-br ${
                        gradients[index % gradients.length]
                      } relative overflow-hidden`}
                    >
                      <div className="absolute inset-0 bg-black/10 group-hover:bg-black/20 transition-colors" />
                      <div className="absolute bottom-4 left-4 right-4">
                        <div className="flex items-center gap-2 text-white/90 text-sm">
                          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                            <path
                              fillRule="evenodd"
                              d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"
                              clipRule="evenodd"
                            />
                          </svg>
                          <span>{post.view_count}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 카드 내용 */}
                  <div className="p-5">
                    {/* 제목 */}
                    <h2 className="text-xl font-bold text-gray-900 mb-3 line-clamp-2 group-hover:text-blue-600 transition-colors">
                      {post.title}
                    </h2>

                    {/* 내용 미리보기 */}
                    <p className="text-gray-600 text-sm mb-4 line-clamp-3 leading-relaxed">
                      {post.content}
                    </p>

                    {/* 태그 */}
                    {post.tags && post.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-4">
                        {post.tags.slice(0, 3).map((tag, tagIndex) => (
                          <span
                            key={tagIndex}
                            className="px-2.5 py-1 bg-gradient-to-r from-blue-100 to-purple-100 text-blue-700 rounded-full text-xs font-medium"
                          >
                            #{tag}
                          </span>
                        ))}
                        {post.tags.length > 3 && (
                          <span className="px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full text-xs font-medium">
                            +{post.tags.length - 3}
                          </span>
                        )}
                      </div>
                    )}

                    {/* 하단 정보 */}
                    <div className="flex items-center justify-between pt-4 border-t">
                      {/* 작성자 */}
                      <div className="flex items-center gap-2">
                        <Avatar className="w-8 h-8">
                          {post.author?.avatar_url ? (
                            <AvatarImage src={post.author.avatar_url} alt={post.author.nickname} />
                          ) : (
                            <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-400 text-white text-sm font-bold">
                              {post.author?.nickname?.[0] || post.author_email[0].toUpperCase()}
                            </AvatarFallback>
                          )}
                        </Avatar>
                        <div>
                          <p className="text-sm font-medium text-gray-900">
                            {post.author?.nickname || post.author_email}
                          </p>
                          <p className="text-xs text-gray-500">{formatDate(post.created_at)}</p>
                        </div>
                      </div>
                    </div>

                    {/* 통계 */}
                    <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <svg className="w-4 h-4 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd" />
                        </svg>
                        <span>{post.likes_count}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <svg className="w-4 h-4 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clipRule="evenodd" />
                        </svg>
                        <span>{post.comments_count}</span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {/* 무한 스크롤 트리거 */}
            <div ref={loadMoreRef} className="py-8">
              {loadingMore && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <SkeletonCard key={i} />
                  ))}
                </div>
              )}
            </div>

            {/* 더 이상 없음 메시지 */}
            {!hasMore && posts.length > 0 && (
              <div className="text-center py-8">
                <p className="text-gray-500">모든 게시글을 확인했습니다 ✨</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
