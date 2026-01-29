import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

function parseTags(tagString: string): string[] {
  if (!tagString.trim()) return [];
  return tagString
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
    .slice(0, 5);
}

export function EditPage() {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [slug, setSlug] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);

  useEffect(() => {
    if (!id || !user) return;
    let cancelled = false;
    let willRedirect = false;
    (async () => {
      try {
        const { data, error } = await supabase
          .from('posts')
          .select('*')
          .eq('id', id)
          .maybeSingle();

        if (error) throw error;
        if (!data) {
          toast.error('게시글을 찾을 수 없습니다.');
          navigate('/');
          willRedirect = true;
          return;
        }
        if (data.author_id !== user.id) {
          toast.error('권한이 없습니다.');
          navigate(`/post/${id}`, { replace: true });
          willRedirect = true;
          return;
        }
        if (cancelled) return;
        setTitle(data.title ?? '');
        setContent(data.content ?? '');
        setTags(Array.isArray(data.tags) ? data.tags.join(', ') : '');
        setIsPublic(data.is_public ?? true);
        setSlug(data.slug ?? '');
      } catch (e) {
        if (!cancelled) {
          console.error('게시글 불러오기 실패:', e);
          toast.error('게시글을 불러올 수 없습니다.');
          navigate('/');
          willRedirect = true;
        }
      } finally {
        if (!cancelled && !willRedirect) setFetchLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, user, navigate]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (!loading && !fetchLoading) handleSubmit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [loading, fetchLoading, title, content, tags, isPublic, id, user]);

  const validateForm = (): boolean => {
    if (!title.trim()) {
      toast.error('제목을 입력해주세요.');
      return false;
    }
    if (title.length > 200) {
      toast.error('제목은 200자 이내로 입력해주세요.');
      return false;
    }
    if (!content.trim()) {
      toast.error('내용을 입력해주세요.');
      return false;
    }
    const tagArray = parseTags(tags);
    if (tagArray.length > 5) {
      toast.error('태그는 최대 5개까지 입력할 수 있습니다.');
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!user || !id) return;
    if (!validateForm()) return;

    setLoading(true);
    try {
      const tagArray = parseTags(tags);
      const { error } = await supabase
        .from('posts')
        .update({
          title: title.trim(),
          content: content.trim(),
          tags: tagArray,
          is_public: isPublic,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('author_id', user.id);

      if (error) throw error;
      toast.success('수정되었습니다.');
      navigate(`/post/${id}`);
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : '수정에 실패했습니다.';
      console.error('수정 실패:', err);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (title || content || tags) {
      if (window.confirm('수정 중인 내용이 있습니다. 정말 취소하시겠습니까?')) {
        navigate(`/post/${id}`);
      }
    } else {
      navigate(`/post/${id}`);
    }
  };

  const titleLength = title.length;
  const contentLength = content.length;
  const tagCount = parseTags(tags).length;

  if (fetchLoading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <p className="text-lg text-gray-500">로딩 중...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* 상단 헤더 - WritePage와 동일 */}
      <div className="bg-white border-b sticky top-0 z-10 shadow-sm backdrop-blur-sm bg-white/95">
        <div className="max-w-5xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-gray-900">✏️ 게시글 수정</h1>
              </div>
              <p className="text-sm text-gray-600 mt-1">
                작성자: <span className="font-semibold">{profile?.nickname || user?.email}</span>
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={handleCancel}
                disabled={loading}
                className="hover:bg-gray-100"
              >
                취소
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={loading}
                className="px-6 bg-blue-600 hover:bg-blue-700"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    저장 중...
                  </span>
                ) : (
                  <>
                    <span>저장</span>
                    <kbd className="hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border bg-white px-1.5 text-[10px] font-medium opacity-100 ml-1">
                      Ctrl+S
                    </kbd>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* 메인 콘텐츠 - WritePage와 동일 레이아웃 */}
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="bg-white rounded-xl shadow-lg border overflow-hidden">
          {/* 제목 입력 */}
          <div className="p-8 border-b bg-gradient-to-r from-blue-50 to-purple-50">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="제목을 입력하세요"
              className="w-full text-4xl font-bold placeholder-gray-300 focus:outline-none bg-transparent"
              disabled={loading}
              maxLength={200}
            />
            <div className="flex items-center justify-between mt-3">
              <p className={`text-xs font-medium ${titleLength > 180 ? 'text-red-500' : 'text-gray-400'}`}>
                {titleLength}/200자
              </p>
              {titleLength === 0 && (
                <p className="text-xs text-gray-500">✨ 매력적인 제목을 작성해보세요</p>
              )}
            </div>
          </div>

          {/* 태그 입력 */}
          <div className="px-8 py-5 bg-gray-50 border-b">
            <div className="flex items-center gap-3 mb-2">
              <Label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <span>🏷️</span>
                <span>태그</span>
              </Label>
              <span className={`text-xs font-medium ${tagCount > 5 ? 'text-red-500' : 'text-gray-500'}`}>
                ({tagCount}/5)
              </span>
            </div>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="태그를 입력하세요 (쉼표로 구분, 최대 5개)"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm transition-all"
              disabled={loading}
            />
            {tags && (
              <div className="flex flex-wrap gap-2 mt-3">
                {parseTags(tags).slice(0, 5).map((tag, index) => (
                  <span
                    key={index}
                    className="px-3 py-1.5 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-full text-xs font-medium shadow-sm"
                  >
                    #{tag}
                  </span>
                ))}
                {parseTags(tags).length > 5 && (
                  <span className="text-xs text-red-600 font-medium flex items-center gap-1 bg-red-50 px-2 py-1 rounded">
                    <span>⚠️</span>
                    최대 5개까지만 허용됩니다
                  </span>
                )}
              </div>
            )}
            <p className="text-xs text-gray-500 mt-2">
              💡 예: React, TypeScript, 개발일기 (쉼표로 구분)
            </p>
          </div>

          {/* 내용 입력 */}
          <div className="p-8 relative">
            <div className="flex items-center justify-between mb-4">
              <Label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <span>📝</span>
                <span>내용</span>
              </Label>
              <p className={`text-xs font-medium ${contentLength < 100 ? 'text-orange-500' : 'text-gray-400'}`}>
                {contentLength.toLocaleString()}자
              </p>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="당신의 이야기를 들려주세요...&#10;&#10;• 마크다운 문법을 사용할 수 있습니다&#10;• 자세하고 구체적으로 작성해보세요&#10;• 독자에게 도움이 되는 정보를 담아주세요"
              className="w-full min-h-[500px] text-lg leading-relaxed placeholder-gray-300 focus:outline-none resize-none border-none focus:ring-0"
              disabled={loading}
            />
            {contentLength < 100 && contentLength > 0 && (
              <p className="text-xs text-orange-500 mt-2 flex items-center gap-1">
                <span>💡</span>
                <span>최소 100자 이상 작성하시면 더 좋은 글이 됩니다.</span>
              </p>
            )}
          </div>

          {/* 설정 옵션 - WritePage와 동일 */}
          <div className="px-8 py-6 bg-gradient-to-br from-gray-50 to-blue-50 border-t space-y-4">
            <h3 className="text-sm font-bold text-gray-800 mb-4 flex items-center gap-2">
              <span>⚙️</span>
              <span>게시 설정</span>
            </h3>
            <div className="flex items-center justify-between p-5 bg-white rounded-xl border-2 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${isPublic ? 'bg-blue-100' : 'bg-gray-100'}`}>
                  {isPublic ? (
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  )}
                </div>
                <div>
                  <p className="font-semibold text-gray-900">공개 여부</p>
                  <p className="text-sm text-gray-600">
                    {isPublic ? '🌍 모든 사용자가 볼 수 있습니다' : '🔒 나만 볼 수 있습니다'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`text-sm font-medium transition-colors ${!isPublic ? 'text-gray-900' : 'text-gray-400'}`}>
                  비공개
                </span>
                <Switch checked={isPublic} onCheckedChange={setIsPublic} disabled={loading} />
                <span className={`text-sm font-medium transition-colors ${isPublic ? 'text-blue-600' : 'text-gray-400'}`}>
                  공개
                </span>
              </div>
            </div>
            <div className="p-5 bg-white rounded-xl border-2 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <div className="p-2 rounded-lg bg-purple-100">
                  <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                </div>
                <p className="text-sm font-semibold text-gray-800">게시글 URL</p>
              </div>
              <div className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg text-sm font-mono border border-blue-200">
                <span className="text-gray-500">myblog.com/post/</span>
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600 font-bold">
                  {slug || (id ?? '')}
                </span>
              </div>
              <p className="text-xs text-gray-600 mt-3 flex items-center gap-1">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                </svg>
                <span>수정 시 URL은 변경되지 않습니다</span>
              </p>
            </div>
          </div>
        </div>

        {/* 작성 팁 - WritePage와 동일 */}
        <div className="mt-6 bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-6 shadow-sm">
          <h3 className="font-bold text-blue-900 mb-4 flex items-center gap-2 text-base">
            <span className="text-2xl">💡</span>
            <span>작성 팁</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex items-start gap-3 bg-white/60 backdrop-blur-sm p-3 rounded-lg">
              <span className="text-blue-600 font-bold">1</span>
              <span className="text-sm text-blue-900">명확하고 흥미로운 제목으로 독자의 관심을 끌어보세요</span>
            </div>
            <div className="flex items-start gap-3 bg-white/60 backdrop-blur-sm p-3 rounded-lg">
              <span className="text-blue-600 font-bold">2</span>
              <span className="text-sm text-blue-900">문단을 나누어 읽기 쉽게 작성하세요</span>
            </div>
            <div className="flex items-start gap-3 bg-white/60 backdrop-blur-sm p-3 rounded-lg">
              <span className="text-blue-600 font-bold">3</span>
              <span className="text-sm text-blue-900">관련 태그를 추가하여 다른 사람들이 쉽게 찾을 수 있게 하세요</span>
            </div>
            <div className="flex items-start gap-3 bg-white/60 backdrop-blur-sm p-3 rounded-lg">
              <span className="text-blue-600 font-bold">4</span>
              <span className="text-sm text-blue-900">비공개로 저장하여 먼저 검토한 후 나중에 공개할 수 있습니다</span>
            </div>
          </div>
          <div className="mt-4 p-3 bg-white/80 rounded-lg border border-blue-300">
            <p className="text-xs text-blue-800 font-medium">
              ⌨️ <span className="font-bold">Ctrl + S</span>를 눌러 빠르게 저장할 수 있습니다!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
