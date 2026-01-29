import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

const AUTOSAVE_KEY = 'myblog-draft';
const AUTOSAVE_INTERVAL = 3000; // 3초마다 자동 저장

export function WritePage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [slug, setSlug] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 컴포넌트 마운트 시 임시 저장된 내용 불러오기
  useEffect(() => {
    const savedDraft = localStorage.getItem(AUTOSAVE_KEY);
    if (savedDraft) {
      try {
        const draft = JSON.parse(savedDraft);
        if (window.confirm('임시 저장된 글이 있습니다. 불러올까요?')) {
          setTitle(draft.title || '');
          setContent(draft.content || '');
          setTags(draft.tags || '');
          setIsPublic(draft.isPublic ?? true);
          toast.success('임시 저장된 글을 불러왔습니다.');
        }
      } catch (error) {
        console.error('임시 저장 데이터 파싱 실패:', error);
      }
    }
  }, []);

  // 자동 저장 기능
  useEffect(() => {
    const saveTimer = setTimeout(() => {
      if (title || content || tags) {
        const draft = { title, content, tags, isPublic };
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(draft));
        setLastSaved(new Date());
      }
    }, AUTOSAVE_INTERVAL);

    return () => clearTimeout(saveTimer);
  }, [title, content, tags, isPublic]);

  // 제목을 기반으로 URL slug 자동 생성
  useEffect(() => {
    if (title) {
      const generatedSlug = generateSlug(title);
      setSlug(generatedSlug);
    }
  }, [title]);

  // 키보드 단축키 (Ctrl+S로 발행)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (!loading) {
          handleSubmit();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [title, content, tags, isPublic, loading]);

  // 한글과 영문을 URL 친화적인 형태로 변환
  const generateSlug = (text: string): string => {
    // 특수문자 제거 및 공백을 하이픈으로 변경
    return text
      .toLowerCase()
      .replace(/[^\w\s가-힣-]/g, '') // 특수문자 제거
      .replace(/\s+/g, '-') // 공백을 하이픈으로
      .replace(/-+/g, '-') // 연속된 하이픈을 하나로
      .substring(0, 100); // 최대 100자
  };

  // 태그 파싱 (쉼표로 구분, 최대 5개)
  const parseTags = (tagString: string): string[] => {
    if (!tagString.trim()) return [];
    
    return tagString
      .split(',')
      .map(tag => tag.trim())
      .filter(tag => tag.length > 0)
      .slice(0, 5); // 최대 5개만
  };

  const validateForm = () => {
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

  const validateImageFile = (file: File) => {
    const maxSize = 5 * 1024 * 1024; // 5MB
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

    if (!allowedTypes.includes(file.type)) {
      toast.error('지원하지 않는 파일 형식입니다. jpg, png, gif, webp만 가능합니다.');
      return false;
    }

    if (file.size > maxSize) {
      toast.error('파일이 너무 큽니다. 최대 5MB까지 업로드할 수 있습니다.');
      return false;
    }

    return true;
  };

  const handleImageChange = (file: File | null) => {
    if (!file) return;

    if (!validateImageFile(file)) {
      setCoverFile(null);
      setCoverPreview(null);
      return;
    }

    setCoverFile(file);
    setUploadProgress(0);

    const previewUrl = URL.createObjectURL(file);
    setCoverPreview(previewUrl);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (loading) return;

    const file = event.dataTransfer.files?.[0];
    if (!file) return;

    handleImageChange(file);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  const handleImageRemove = () => {
    setCoverFile(null);
    if (coverPreview) {
      URL.revokeObjectURL(coverPreview);
    }
    setCoverPreview(null);
    setUploadProgress(0);
  };

  const resizeImage = (file: File, maxSize = 1920): Promise<Blob | File> => {
    return new Promise((resolve, reject) => {
      const image = new Image();

      image.onload = () => {
        const { width, height } = image;

        if (width <= maxSize && height <= maxSize) {
          resolve(file);
          return;
        }

        const scale = Math.min(maxSize / width, maxSize / height);
        const targetWidth = Math.round(width * scale);
        const targetHeight = Math.round(height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.drawImage(image, 0, 0, targetWidth, targetHeight);

        const outputType =
          file.type === 'image/png' || file.type === 'image/webp'
            ? file.type
            : 'image/jpeg';

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('이미지 변환에 실패했습니다.'));
              return;
            }
            resolve(blob);
          },
          outputType,
          0.9
        );
      };

      image.onerror = () => {
        reject(new Error('이미지를 불러오지 못했습니다.'));
      };

      image.src = URL.createObjectURL(file);
    });
  };

  const handleSubmit = async () => {
    if (!user) {
      toast.error('로그인이 필요합니다.');
      navigate('/login');
      return;
    }

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setIsUploadingImage(false);
    setUploadProgress(0);

    try {
      const tagArray = parseTags(tags);
      const authorEmail =
        user.email ?? (user.user_metadata?.email as string | undefined) ?? '';

      // 같은 slug가 있는지 확인 (0건이어도 에러 안 나도록 maybeSingle 사용)
      let finalSlug = (slug || '').trim() || `post-${Date.now()}`;
      const { data: existingPost } = await supabase
        .from('posts')
        .select('slug')
        .eq('slug', finalSlug)
        .maybeSingle();

      if (existingPost) {
        finalSlug = `${slug || 'post'}-${Date.now()}`;
      }

      let thumbnailUrl: string | null = null;

      if (coverFile) {
        try {
          setIsUploadingImage(true);
          setUploadProgress(10);

          const resized = await resizeImage(coverFile);
          setUploadProgress(40);

          const fileExt =
            coverFile.name.split('.').pop()?.toLowerCase() ||
            (coverFile.type === 'image/png'
              ? 'png'
              : coverFile.type === 'image/webp'
              ? 'webp'
              : 'jpg');

          const fileName = `${Date.now()}.${fileExt}`;
          const filePath = `thumbnails/${user.id}/${fileName}`;

          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('post-images')
            .upload(filePath, resized, {
              cacheControl: '3600',
              upsert: false,
              contentType: coverFile.type,
            });

          if (uploadError) {
            console.error('이미지 업로드 실패:', uploadError);
            toast.error('대표 이미지 업로드에 실패했습니다.');
          } else if (uploadData) {
            setUploadProgress(80);
            const { data: publicUrlData } = supabase.storage
              .from('post-images')
              .getPublicUrl(uploadData.path);
            thumbnailUrl = publicUrlData.publicUrl;
            setUploadProgress(100);
          }
        } catch (imageError) {
          console.error('이미지 처리 중 오류:', imageError);
          toast.error('이미지 처리 중 오류가 발생했습니다.');
        } finally {
          setIsUploadingImage(false);
        }
      }

      const { data, error } = await supabase
        .from('posts')
        .insert([
          {
            title: title.trim(),
            content: content.trim(),
            author_id: user.id,
            author_email: authorEmail,
            tags: tagArray,
            is_public: isPublic,
            slug: finalSlug,
            thumbnail_url: thumbnailUrl,
          },
        ])
        .select()
        .single();

      if (error) throw error;
      if (!data) throw new Error('게시글이 생성되지 않았습니다.');

      localStorage.removeItem(AUTOSAVE_KEY);

      toast.success(
        isPublic ? '게시글이 발행되었습니다!' : '게시글이 비공개로 저장되었습니다!'
      );
      navigate(`/post/${data.id}`);
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : '게시글 작성에 실패했습니다.';
      console.error('게시글 작성 실패:', err);
      toast.error(msg);
    } finally {
      setLoading(false);
      setIsUploadingImage(false);
    }
  };

  const handleCancel = () => {
    if (title || content || tags) {
      if (window.confirm('작성 중인 내용이 있습니다. 정말 취소하시겠습니까?')) {
        navigate('/');
      }
    } else {
      navigate('/');
    }
  };

  // 글자 수 계산
  const titleLength = title.length;
  const contentLength = content.length;
  const tagCount = parseTags(tags).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* 상단 헤더 */}
      <div className="bg-white border-b sticky top-0 z-10 shadow-sm backdrop-blur-sm bg-white/95">
        <div className="max-w-5xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            {/* 왼쪽: 제목과 작성자 */}
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-gray-900">✍️ 새 게시글 작성</h1>
                {lastSaved && (
                  <span className="text-xs text-gray-500 flex items-center gap-1">
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    자동 저장됨 ({lastSaved.toLocaleTimeString()})
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-600 mt-1">
                작성자: <span className="font-semibold">{profile?.nickname || user?.email}</span>
              </p>
            </div>

            {/* 오른쪽: 버튼들 */}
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
                    발행 중...
                  </span>
                ) : (
                  <>
                    <span>발행하기</span>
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

      {/* 메인 콘텐츠 */}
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

          {/* 대표 이미지 업로드 */}
          <div className="px-8 py-6 bg-white border-b">
            <div className="flex items-center justify-between mb-4">
              <Label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                <span>🖼️</span>
                <span>대표 이미지</span>
              </Label>
              <p className="text-xs text-gray-500">
                jpg, png, gif, webp / 최대 5MB
              </p>
            </div>

            <div
              className="relative flex flex-col items-center justify-center w-full rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 px-6 py-10 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/60 transition-colors"
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onClick={() => {
                if (!loading) {
                  fileInputRef.current?.click();
                }
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0] || null;
                  if (file) {
                    handleImageChange(file);
                  }
                }}
                disabled={loading}
              />

              <div className="flex flex-col items-center gap-3 pointer-events-none">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V8a2 2 0 00-2-2h-3.172a2 2 0 01-1.414-.586l-1.828-1.828A2 2 0 0010.172 3H6a2 2 0 00-2 2v13a2 2 0 002 2z"
                    />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    이미지를 드래그해서 놓거나{' '}
                    <span className="text-blue-600 underline">클릭하여 업로드</span>
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    너무 큰 이미지는 자동으로 최대 1920px로 줄여집니다.
                  </p>
                </div>
              </div>
            </div>

            {coverPreview && (
              <div className="mt-4 relative group">
                <img
                  src={coverPreview}
                  alt="대표 이미지 미리보기"
                  className="w-full max-h-80 object-cover rounded-xl border shadow-sm"
                />
                <button
                  type="button"
                  onClick={handleImageRemove}
                  className="absolute top-3 right-3 rounded-full bg-black/60 text-white text-xs px-2 py-1 shadow-md hover:bg-black/80 transition-colors"
                >
                  ✕ 제거
                </button>
              </div>
            )}

            {(isUploadingImage || uploadProgress > 0) && (
              <div className="mt-4">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-gray-600">
                    이미지 업로드 중...
                  </span>
                  <span className="text-xs text-gray-500">
                    {Math.round(uploadProgress)}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden">
                  <div
                    className="h-2 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all"
                    style={{ width: `${Math.max(5, Math.min(uploadProgress, 100))}%` }}
                  />
                </div>
              </div>
            )}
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

          {/* 설정 옵션 */}
          <div className="px-8 py-6 bg-gradient-to-br from-gray-50 to-blue-50 border-t space-y-4">
            <h3 className="text-sm font-bold text-gray-800 mb-4 flex items-center gap-2">
              <span>⚙️</span>
              <span>게시 설정</span>
            </h3>
            
            {/* 공개/비공개 스위치 */}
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
                <Switch
                  checked={isPublic}
                  onCheckedChange={setIsPublic}
                  disabled={loading}
                />
                <span className={`text-sm font-medium transition-colors ${isPublic ? 'text-blue-600' : 'text-gray-400'}`}>
                  공개
                </span>
              </div>
            </div>

            {/* URL 주소 미리보기 */}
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
                  {slug || 'url-will-be-generated'}
                </span>
              </div>
              <p className="text-xs text-gray-600 mt-3 flex items-center gap-1">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                </svg>
                <span>URL은 제목을 기반으로 자동 생성됩니다</span>
              </p>
            </div>
          </div>
        </div>

        {/* 작성 가이드 */}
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
              ⌨️ <span className="font-bold">Ctrl + S</span>를 눌러 빠르게 발행할 수 있습니다!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
