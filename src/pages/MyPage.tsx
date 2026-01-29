import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Post } from '@/types';

type TabType = 'written' | 'liked';
type SortOption = 'latest' | 'popular' | 'views';
type VisibilityFilter = 'all' | 'public' | 'private';

interface PostWithStats extends Post {
  likes_count: number;
  comments_count: number;
}

export function MyPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [writtenPosts, setWrittenPosts] = useState<PostWithStats[]>([]);
  const [likedPosts, setLikedPosts] = useState<PostWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('written');
  const [sortBy, setSortBy] = useState<SortOption>('latest');
  const [visibilityFilter, setVisibilityFilter] =
    useState<VisibilityFilter>('all');
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [editNickname, setEditNickname] = useState(profile?.nickname ?? '');
  const [editBio, setEditBio] = useState(profile?.bio ?? '');
  const [editEmailPublic, setEditEmailPublic] = useState(
    profile?.email_public ?? true
  );
  const [avatarPreview, setAvatarPreview] = useState<string | null>(
    profile?.avatar_url ?? null
  );
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);

  useEffect(() => {
    if (user) {
      void fetchAll();
    } else {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (profile) {
      setEditNickname(profile.nickname);
      setEditBio(profile.bio ?? '');
      setEditEmailPublic(profile.email_public ?? true);
      setAvatarPreview(profile.avatar_url ?? null);
    }
  }, [profile]);

  const fetchPostStats = async (posts: Post[]): Promise<PostWithStats[]> => {
    const results = await Promise.all(
      posts.map(async (post) => {
        const [likesRes, commentsRes] = await Promise.all([
          supabase
            .from('likes')
            .select('id', { count: 'exact', head: true })
            .eq('post_id', post.id),
          supabase
            .from('comments')
            .select('id', { count: 'exact', head: true })
            .eq('post_id', post.id)
            .eq('is_deleted', false),
        ]);

        return {
          ...post,
          likes_count: likesRes.count ?? 0,
          comments_count: commentsRes.count ?? 0,
        };
      })
    );

    return results;
  };

  const fetchWrittenPosts = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .eq('author_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('작성한 게시글 불러오기 실패:', error);
      return [];
    }

    const posts = (data || []) as Post[];
    return fetchPostStats(posts);
  };

  const fetchLikedPosts = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('likes')
      .select(
        `
        post:posts (
          id,
          title,
          content,
          author_id,
          author_email,
          tags,
          is_public,
          slug,
          view_count,
          created_at,
          updated_at,
          thumbnail_url
        )
      `
      )
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('좋아요한 게시글 불러오기 실패:', error);
      return [];
    }

    const posts =
      (data || [])
        .map((row: any) => row.post)
        .filter((p: Post | null) => !!p) ?? [];

    return fetchPostStats(posts as Post[]);
  };

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [written, liked] = await Promise.all([
        fetchWrittenPosts(),
        fetchLikedPosts(),
      ]);

      if (written) setWrittenPosts(written);
      if (liked) setLikedPosts(liked);
    } catch (error) {
      console.error('마이페이지 데이터 불러오기 실패:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <p className="text-lg">로딩 중...</p>
      </div>
    );
  }

  // 프로필 이미지 또는 첫 글자
  const getProfileDisplay = () => {
    if (profile?.avatar_url) {
      return (
        <img
          src={profile.avatar_url}
          alt={profile.nickname}
          className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-lg"
        />
      );
    }
    
    const displayChar = profile?.nickname?.charAt(0) || user?.email?.charAt(0) || '?';
    return (
      <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center border-4 border-white shadow-lg">
        <span className="text-3xl font-bold text-white">
          {displayChar.toUpperCase()}
        </span>
      </div>
    );
  };

  const handleDeletePost = async (postId: string) => {
    if (!window.confirm('이 게시글을 삭제하시겠습니까?')) return;

    setDeletingPostId(postId);
    try {
      const { error } = await supabase.from('posts').delete().eq('id', postId);
      if (error) throw error;

      setWrittenPosts((prev) => prev.filter((p) => p.id !== postId));
      setLikedPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (error) {
      console.error('게시글 삭제 실패:', error);
    } finally {
      setDeletingPostId(null);
    }
  };

  const currentPosts = (activeTab === 'written'
    ? writtenPosts
    : likedPosts) as PostWithStats[];

  const filteredPosts = currentPosts.filter((post) => {
    if (visibilityFilter === 'public') return post.is_public;
    if (visibilityFilter === 'private') return !post.is_public;
    return true;
  });

  const sortedPosts = [...filteredPosts].sort((a, b) => {
    if (sortBy === 'views') {
      return (b.view_count ?? 0) - (a.view_count ?? 0);
    }

    if (sortBy === 'popular') {
      const scoreA = (a.likes_count ?? 0) + (a.comments_count ?? 0);
      const scoreB = (b.likes_count ?? 0) + (b.comments_count ?? 0);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return (
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
      );
    }

    // 최신순
    return (
      new Date(b.created_at).getTime() -
      new Date(a.created_at).getTime()
    );
  });

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* 프로필 헤더 */}
      <div className="bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl p-8 mb-8 shadow-lg flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6">
        <div className="flex items-start gap-6">
          {getProfileDisplay()}
          <div className="flex-1 text-white">
            <h1 className="text-3xl font-bold mb-2">
              {profile?.nickname || '사용자'}
            </h1>
            <p className="text-blue-100 mb-1">
              {profile?.email_public ?? true ? user?.email : '이메일 비공개'}
            </p>
            {profile?.bio && (
              <p className="text-blue-50 text-sm bg-white/10 rounded-lg px-4 py-2 inline-block mt-1">
                {profile.bio}
              </p>
            )}
          </div>
        </div>
        <div className="self-start">
          <Button
            variant="outline"
            className="bg-white/10 text-white border-white hover:bg-white/20"
            onClick={() => setProfileDialogOpen(true)}
          >
            프로필 편집
          </Button>
        </div>
      </div>

      <div className="border-t pt-8">
        {/* 탭 */}
        <div className="flex items-center justify-between mb-6">
          <div className="inline-flex rounded-full bg-gray-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('written')}
              className={`px-4 py-1.5 text-sm font-medium rounded-full transition ${
                activeTab === 'written'
                  ? 'bg-white shadow text-blue-600'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              작성한 글 ({writtenPosts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('liked')}
              className={`px-4 py-1.5 text-sm font-medium rounded-full transition ${
                activeTab === 'liked'
                  ? 'bg-white shadow text-blue-600'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              좋아요한 글 ({likedPosts.length})
            </button>
          </div>

          {/* 정렬 + 필터 */}
          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
            <div className="flex items-center gap-1">
              <span className="text-gray-500">정렬:</span>
              <div className="inline-flex rounded-full bg-gray-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setSortBy('latest')}
                  className={`px-2 py-1 rounded-full ${
                    sortBy === 'latest'
                      ? 'bg-white text-blue-600 shadow'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  최신순
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('popular')}
                  className={`px-2 py-1 rounded-full ${
                    sortBy === 'popular'
                      ? 'bg-white text-blue-600 shadow'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  인기순
                </button>
                <button
                  type="button"
                  onClick={() => setSortBy('views')}
                  className={`px-2 py-1 rounded-full ${
                    sortBy === 'views'
                      ? 'bg-white text-blue-600 shadow'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  조회수순
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-gray-500">공개 범위:</span>
              <div className="inline-flex rounded-full bg-gray-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setVisibilityFilter('all')}
                  className={`px-2 py-1 rounded-full ${
                    visibilityFilter === 'all'
                      ? 'bg-white text-blue-600 shadow'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  전체
                </button>
                <button
                  type="button"
                  onClick={() => setVisibilityFilter('public')}
                  className={`px-2 py-1 rounded-full ${
                    visibilityFilter === 'public'
                      ? 'bg-white text-blue-600 shadow'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  공개
                </button>
                <button
                  type="button"
                  onClick={() => setVisibilityFilter('private')}
                  className={`px-2 py-1 rounded-full ${
                    visibilityFilter === 'private'
                      ? 'bg-white text-blue-600 shadow'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  비공개
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 리스트 */}
        {sortedPosts.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 mb-4">
              {activeTab === 'written'
                ? '작성한 게시글이 없습니다.'
                : '좋아요한 게시글이 없습니다.'}
            </p>
            {activeTab === 'written' && (
              <Button onClick={() => navigate('/write')}>
                첫 게시글 작성하기
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {sortedPosts.map((post) => (
              <div
                key={post.id}
                onClick={() => navigate(`/post/${post.id}`)}
                className="relative border rounded-lg p-5 hover:shadow-md transition-all bg-white hover:border-blue-300 cursor-pointer group"
              >
                {/* 수정/삭제 (내가 작성한 글일 때만) */}
                {activeTab === 'written' && (
                  <div className="absolute top-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/post/${post.id}/edit`);
                      }}
                    >
                      수정
                    </Button>
                    <Button
                      variant="destructive"
                      size="xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeletePost(post.id);
                      }}
                      disabled={deletingPostId === post.id}
                    >
                      {deletingPostId === post.id ? '삭제 중...' : '삭제'}
                    </Button>
                  </div>
                )}

                <div className="flex items-start justify-between mb-2">
                  <h3 className="text-xl font-semibold text-gray-900 group-hover:text-blue-600 transition flex-1">
                    {post.title}
                  </h3>
                  {!post.is_public && (
                    <span className="px-2 py-1 bg-orange-100 text-orange-700 rounded text-xs font-semibold ml-2">
                      🔒 비공개
                    </span>
                  )}
                </div>

                <p className="text-gray-600 mb-3 line-clamp-2 leading-relaxed">
                  {post.content}
                </p>

                {post.tags && post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {post.tags.map((tag, index) => (
                      <span
                        key={index}
                        className="px-2 py-1 bg-blue-50 text-blue-600 rounded-full text-xs font-medium"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-gray-500 mt-2">
                  <span>
                    {new Date(post.created_at).toLocaleDateString('ko-KR')}
                  </span>
                  <div className="flex items-center gap-3">
                    <span>조회수 {post.view_count ?? 0}</span>
                    <span>좋아요 {post.likes_count ?? 0}</span>
                    <span>댓글 {post.comments_count ?? 0}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 프로필 편집 모달 */}
      <Dialog open={profileDialogOpen} onOpenChange={setProfileDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>프로필 편집</DialogTitle>
            <DialogDescription>
              프로필 사진과 정보를 수정할 수 있습니다.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-2">
            {/* 프로필 사진 */}
            <div>
              <p className="text-sm font-medium text-gray-800 mb-2">
                프로필 사진
              </p>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full overflow-hidden bg-gray-100 border">
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="프로필 미리보기"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">
                      없음
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <div
                    className="border-2 border-dashed border-gray-300 rounded-lg px-4 py-3 text-xs text-gray-600 cursor-pointer hover:border-blue-400 hover:bg-blue-50/40 transition"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files?.[0];
                      if (file) {
                        if (
                          !['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(
                            file.type
                          )
                        ) {
                          alert(
                            '이미지 파일만 업로드할 수 있습니다 (jpg, png, gif, webp).'
                          );
                          return;
                        }
                        if (file.size > 5 * 1024 * 1024) {
                          alert('파일이 너무 큽니다. 최대 5MB까지 업로드할 수 있습니다.');
                          return;
                        }
                        setAvatarFile(file);
                        setAvatarPreview(URL.createObjectURL(file));
                      }
                    }}
                    onClick={() => {
                      const input = document.getElementById(
                        'profile-avatar-input'
                      ) as HTMLInputElement | null;
                      input?.click();
                    }}
                  >
                    <p className="font-medium mb-1">사진 변경</p>
                    <p>이미지를 드래그하거나 클릭해서 업로드하세요. (최대 5MB)</p>
                  </div>
                  <input
                    id="profile-avatar-input"
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (
                        !['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(
                          file.type
                        )
                      ) {
                        alert(
                          '이미지 파일만 업로드할 수 있습니다 (jpg, png, gif, webp).'
                        );
                        return;
                      }
                      if (file.size > 5 * 1024 * 1024) {
                        alert('파일이 너무 큽니다. 최대 5MB까지 업로드할 수 있습니다.');
                        return;
                      }
                      setAvatarFile(file);
                      setAvatarPreview(URL.createObjectURL(file));
                    }}
                  />
                </div>
              </div>
            </div>

            {/* 닉네임 */}
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-800">
                닉네임
              </label>
              <Input
                value={editNickname}
                onChange={(e) => setEditNickname(e.target.value)}
                maxLength={30}
                placeholder="닉네임을 입력하세요"
              />
            </div>

            {/* 한 줄 소개 */}
            <div className="space-y-1">
              <label className="text-sm font-medium text-gray-800">
                한 줄 소개
              </label>
              <textarea
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                maxLength={100}
                placeholder="간단한 소개를 입력하세요 (최대 100자)"
                className="w-full min-h-[60px] rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-400 text-right">
                {editBio.length}/100자
              </p>
            </div>

            {/* 이메일 공개 여부 */}
            <div className="flex items-center justify-between rounded-md border bg-gray-50 px-3 py-2">
              <div>
                <p className="text-sm font-medium text-gray-800">
                  이메일 공개 여부
                </p>
                <p className="text-xs text-gray-500">
                  공개로 설정하면 프로필에 이메일이 표시됩니다.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">비공개</span>
                <Switch
                  checked={editEmailPublic}
                  onCheckedChange={(v) => setEditEmailPublic(Boolean(v))}
                />
                <span className="text-xs text-gray-800">공개</span>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setProfileDialogOpen(false)}
              disabled={profileSaving || avatarUploading}
            >
              취소
            </Button>
            <Button
              onClick={async () => {
                if (!user) return;

                setProfileSaving(true);
                let avatarUrl = profile?.avatar_url ?? null;

                try {
                  if (avatarFile) {
                    setAvatarUploading(true);
                    const ext =
                      avatarFile.name.split('.').pop()?.toLowerCase() ?? 'jpg';
                    const fileName = `${user.id}-${Date.now()}.${ext}`;
                    const filePath = `avatars/${fileName}`;

                    const { data, error } = await supabase.storage
                      .from('avatars')
                      .upload(filePath, avatarFile, {
                        cacheControl: '3600',
                        upsert: true,
                      });

                    if (error) {
                      console.error('프로필 이미지 업로드 실패:', error);
                    } else if (data) {
                      const { data: publicUrlData } = supabase.storage
                        .from('avatars')
                        .getPublicUrl(data.path);
                      avatarUrl = publicUrlData.publicUrl;
                    }
                  }

                  const updates: Record<string, unknown> = {
                    nickname: editNickname.trim() || profile?.nickname,
                    bio: editBio.trim(),
                    email_public: editEmailPublic,
                    updated_at: new Date().toISOString(),
                  };
                  if (avatarUrl) {
                    updates.avatar_url = avatarUrl;
                  }

                  const { error: updateError } = await supabase
                    .from('profiles')
                    .update(updates)
                    .eq('id', user.id);

                  if (updateError) {
                    console.error('프로필 업데이트 실패:', updateError);
                    alert('프로필 수정에 실패했습니다.');
                  } else {
                    alert('프로필이 수정되었습니다.');
                    setProfileDialogOpen(false);
                    window.location.reload();
                  }
                } finally {
                  setAvatarUploading(false);
                  setProfileSaving(false);
                }
              }}
              disabled={profileSaving}
            >
              {profileSaving ? '저장 중...' : '저장'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
