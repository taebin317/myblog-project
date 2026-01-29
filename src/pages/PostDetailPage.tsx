import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import type { Profile, Comment as CommentType } from '@/types';
import { Heart, Share2, Pencil, Trash2 } from 'lucide-react';

interface PostDetail {
  id: string;
  title: string;
  content: string;
  created_at: string;
  author_id: string;
  author_email: string;
  tags?: string[] | null;
  is_public: boolean;
  slug: string;
  view_count: number;
}

interface CommentWithAuthor extends CommentType {
  author?: Profile;
}

function formatDetailDate(dateString: string): string {
  const d = new Date(dateString);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

export function PostDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [post, setPost] = useState<PostDetail | null>(null);
  const [author, setAuthor] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [likesCount, setLikesCount] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [likeLoading, setLikeLoading] = useState(false);
  const [likeAnimating, setLikeAnimating] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsPage, setCommentsPage] = useState(0);
  const [hasMoreComments, setHasMoreComments] = useState(true);
  const [commentInput, setCommentInput] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const commentTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const replyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const COMMENTS_PER_PAGE = 20;

  const fetchPost = useCallback(async () => {
    if (!id) return;
    try {
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;

      if (!data.is_public && data.author_id !== user?.id) {
        toast.error('비공개 게시글입니다.');
        navigate('/');
        return;
      }

      setPost(data);

      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.author_id)
        .single();
      setAuthor(profileData ?? null);
    } catch (e) {
      console.error('게시글 불러오기 실패:', e);
      setPost(null);
    } finally {
      setLoading(false);
    }
  }, [id, user?.id, navigate]);

  const fetchLikes = useCallback(async () => {
    if (!id) return;
    const [countRes, userLikeRes] = await Promise.all([
      supabase.from('likes').select('id', { count: 'exact', head: true }).eq('post_id', id),
      user
        ? supabase.from('likes').select('id').eq('post_id', id).eq('user_id', user.id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    setLikesCount(countRes.count ?? 0);
    setIsLiked(!!userLikeRes.data);
  }, [id, user?.id]);

  useEffect(() => {
    if (id) {
      fetchPost();
      fetchLikes();
    }
  }, [id, fetchPost, fetchLikes]);

  const autoResizeTextarea = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };

  const formatRelativeTime = (dateString: string) => {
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

  const fetchComments = useCallback(
    async (page: number, append = false) => {
      if (!id) return;
      try {
        if (!append) {
          setCommentsLoading(true);
        }
        const from = page * COMMENTS_PER_PAGE;
        const to = from + COMMENTS_PER_PAGE - 1;

        const { data, error } = await supabase
          .from('comments')
          .select('*')
          .eq('post_id', id)
          .order('created_at', { ascending: false })
          .range(from, to);

        if (error) throw error;

        const commentList: CommentType[] = data ?? [];
        if (commentList.length === 0) {
          if (!append) {
            setComments([]);
          }
          setHasMoreComments(false);
          return;
        }

        const userIds = Array.from(new Set(commentList.map((c) => c.user_id)));
        let profilesById: Record<string, Profile> = {};

        if (userIds.length > 0) {
          const { data: profileRows, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .in('id', userIds);

          if (profileError) {
            console.error('댓글 작성자 정보 불러오기 실패:', profileError);
          } else {
            profilesById = (profileRows ?? []).reduce<Record<string, Profile>>(
              (acc, p) => {
                acc[p.id] = p as Profile;
                return acc;
              },
              {}
            );
          }
        }

        const withAuthor: CommentWithAuthor[] = commentList.map((c) => ({
          ...c,
          author: profilesById[c.user_id],
        }));

        if (append) {
          setComments((prev) => [...prev, ...withAuthor]);
        } else {
          setComments(withAuthor);
        }

        setHasMoreComments(withAuthor.length === COMMENTS_PER_PAGE);
      } catch (error) {
        console.error('댓글 불러오기 실패:', error);
        toast.error('댓글을 불러오지 못했습니다.');
      } finally {
        setCommentsLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    if (id) {
      setCommentsPage(0);
      setHasMoreComments(true);
      fetchComments(0, false);
    }
  }, [id, fetchComments]);

  const incrementViewCount = useCallback(async () => {
    if (!id) return;
    try {
      await supabase.rpc('increment_view_count', { post_id: id });
    } catch (e) {
      console.error('조회수 증가 실패:', e);
    }
  }, [id]);

  useEffect(() => {
    if (id) incrementViewCount();
  }, [id, incrementViewCount]);

  const handleReplyClick = (comment: CommentWithAuthor, authorName: string) => {
    if (!user) {
      toast.error('로그인 후 답글을 작성할 수 있습니다.');
      return;
    }
    if (comment.is_deleted) {
      toast.error('삭제된 댓글에는 답글을 달 수 없습니다.');
      return;
    }

    const mention = `@${authorName} `;
    setReplyingToId(comment.id);
    setReplyContent((prev) => {
      if (prev.startsWith(mention)) return prev;
      return mention;
    });

    setTimeout(() => {
      if (replyTextareaRef.current) {
        replyTextareaRef.current.focus();
        autoResizeTextarea(replyTextareaRef.current);
      }
    }, 0);
  };

  const handleSubmitReply = async () => {
    if (!user) {
      toast.error('로그인 후 답글을 작성할 수 있습니다.');
      return;
    }

    if (!replyingToId) {
      toast.error('대상 댓글을 찾을 수 없습니다.');
      return;
    }

    const trimmed = replyContent.trim();
    if (!trimmed) {
      toast.error('답글 내용을 입력해주세요.');
      return;
    }
    if (trimmed.length > 1000) {
      toast.error('답글은 최대 1000자까지 작성할 수 있습니다.');
      return;
    }

    if (!id) return;

    const target = comments.find((c) => c.id === replyingToId);
    if (!target) {
      toast.error('대상 댓글을 찾을 수 없습니다.');
      return;
    }
    if (target.is_deleted) {
      toast.error('삭제된 댓글에는 답글을 달 수 없습니다.');
      return;
    }

    // 최대 2단계까지: 최상위(depth 0) 아래에 depth 1로만 저장
    const parentId = target.parent_comment_id ?? target.id;

    setReplySubmitting(true);
    try {
      const { data, error } = await supabase
        .from('comments')
        .insert([
          {
            post_id: id,
            user_id: user.id,
            content: trimmed,
            parent_comment_id: parentId,
            depth: 1,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      const newComment: CommentType = data as CommentType;

      let authorProfile: Profile | undefined;
      if (user) {
        const { data: profileRow } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();
        authorProfile = (profileRow as Profile) ?? undefined;
      }

      setComments((prev) => [
        {
          ...newComment,
          author: authorProfile,
        },
        ...prev,
      ]);

      setReplyingToId(null);
      setReplyContent('');
      autoResizeTextarea(replyTextareaRef.current);
      toast.success('답글이 작성되었습니다.');
    } catch (error) {
      console.error('답글 작성 실패:', error);
      toast.error('답글 작성에 실패했습니다.');
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleSubmitComment = async () => {
    if (!user) {
      toast.error('로그인 후 댓글을 작성할 수 있습니다.');
      return;
    }

    const trimmed = commentInput.trim();
    if (!trimmed) {
      toast.error('댓글 내용을 입력해주세요.');
      return;
    }
    if (trimmed.length > 1000) {
      toast.error('댓글은 최대 1000자까지 작성할 수 있습니다.');
      return;
    }

    if (!id) return;

    setCommentSubmitting(true);
    try {
      const { data, error } = await supabase
        .from('comments')
        .insert([
          {
            post_id: id,
            user_id: user.id,
            content: trimmed,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      const newComment: CommentType = data as CommentType;

      let authorProfile: Profile | undefined;
      if (user) {
        const { data: profileRow } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();
        authorProfile = (profileRow as Profile) ?? undefined;
      }

      setComments((prev) => [
        {
          ...newComment,
          author: authorProfile,
        },
        ...prev,
      ]);
      setCommentInput('');
      autoResizeTextarea(commentTextareaRef.current);
      toast.success('댓글이 작성되었습니다.');
    } catch (error) {
      console.error('댓글 작성 실패:', error);
      toast.error('댓글 작성에 실패했습니다.');
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleStartEditComment = (comment: CommentWithAuthor) => {
    if (!user || user.id !== comment.user_id) {
      toast.error('본인 댓글만 수정할 수 있습니다.');
      return;
    }
    if (comment.is_deleted) {
      toast.error('삭제된 댓글은 수정할 수 없습니다.');
      return;
    }
    setEditingCommentId(comment.id);
    setEditingContent(comment.content);
    setTimeout(() => {
      autoResizeTextarea(editTextareaRef.current);
    }, 0);
  };

  const handleCancelEditComment = () => {
    setEditingCommentId(null);
    setEditingContent('');
  };

  const handleSaveEditComment = async () => {
    if (!editingCommentId) return;
    if (!user) {
      toast.error('로그인 후 댓글을 수정할 수 있습니다.');
      return;
    }

    const target = comments.find((c) => c.id === editingCommentId);
    if (!target) {
      toast.error('대상 댓글을 찾을 수 없습니다.');
      return;
    }
    if (target.user_id !== user.id) {
      toast.error('본인 댓글만 수정할 수 있습니다.');
      return;
    }
    if (target.is_deleted) {
      toast.error('삭제된 댓글은 수정할 수 없습니다.');
      return;
    }

    const trimmed = editingContent.trim();
    if (!trimmed) {
      toast.error('댓글 내용을 입력해주세요.');
      return;
    }
    if (trimmed.length > 1000) {
      toast.error('댓글은 최대 1000자까지 작성할 수 있습니다.');
      return;
    }

    try {
      const { error } = await supabase
        .from('comments')
        .update({ content: trimmed })
        .eq('id', editingCommentId)
        .eq('user_id', user.id);

      if (error) throw error;

      setComments((prev) =>
        prev.map((c) =>
          c.id === editingCommentId ? { ...c, content: trimmed } : c
        )
      );
      toast.success('댓글이 수정되었습니다.');
      handleCancelEditComment();
    } catch (error) {
      console.error('댓글 수정 실패:', error);
      toast.error('댓글 수정에 실패했습니다.');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!user) {
      toast.error('로그인 후 댓글을 삭제할 수 있습니다.');
      return;
    }

    const target = comments.find((c) => c.id === commentId);
    if (!target) {
      toast.error('대상 댓글을 찾을 수 없습니다.');
      return;
    }
    if (target.user_id !== user.id) {
      toast.error('본인 댓글만 삭제할 수 있습니다.');
      return;
    }
    if (target.is_deleted) {
      toast.error('이미 삭제된 댓글입니다.');
      return;
    }

    if (!window.confirm('정말 이 댓글을 삭제하시겠습니까?')) return;

    setDeletingCommentId(commentId);
    try {
      const { error } = await supabase
        .from('comments')
        .update({ is_deleted: true, deleted_at: new Date().toISOString() })
        .eq('id', commentId)
        .eq('user_id', user.id);
      if (error) throw error;

      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId ? { ...c, is_deleted: true } : c
        )
      );
      toast.success('댓글이 삭제되었습니다.');
    } catch (error) {
      console.error('댓글 삭제 실패:', error);
      toast.error('댓글 삭제에 실패했습니다.');
    } finally {
      setDeletingCommentId(null);
    }
  };

  const handleLoadMoreComments = () => {
    if (!hasMoreComments || commentsLoading) return;
    const nextPage = commentsPage + 1;
    setCommentsPage(nextPage);
    fetchComments(nextPage, true);
  };

  const toggleLike = async () => {
    if (!user) {
      toast.error('로그인이 필요합니다.');
      navigate('/login');
      return;
    }
    if (!id || likeLoading) return;
    setLikeLoading(true);
    try {
      if (isLiked) {
        const { error } = await supabase
          .from('likes')
          .delete()
          .eq('post_id', id)
          .eq('user_id', user.id);
        if (error) throw error;
        setIsLiked(false);
        setLikesCount((c) => Math.max(0, c - 1));
        toast.success('좋아요를 취소했습니다.');
      } else {
        const { error } = await supabase
          .from('likes')
          .insert({ post_id: id, user_id: user.id });
        // 중복 key(이미 좋아요 한 경우)는 무시
        if (error && (error as any).code !== '23505') {
          throw error;
        }
        if (!isLiked) {
          setIsLiked(true);
          setLikesCount((c) => c + 1);
          toast.success('이 글을 좋아합니다!');
        }
      }
    } catch (e) {
      console.error('좋아요 처리 실패:', e);
      toast.error('좋아요 처리에 실패했습니다.');
    } finally {
      setLikeLoading(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('주소가 클립보드에 복사되었습니다.');
    } catch {
      toast.error('주소 복사에 실패했습니다.');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!id) return;
    setDeleteLoading(true);
    try {
      const { error } = await supabase.from('posts').delete().eq('id', id);
      if (error) throw error;
      toast.success('게시글이 삭제되었습니다.');
      setDeleteModalOpen(false);
      navigate('/');
    } catch (e) {
      console.error('게시글 삭제 실패:', e);
      toast.error('게시글 삭제에 실패했습니다.');
    } finally {
      setDeleteLoading(false);
    }
  };

  // 부모-자식 관계를 고려한 표시용 댓글 리스트 (최신 상위 댓글 우선)
  const threadedComments: CommentWithAuthor[] = (() => {
    if (!comments.length) return [];

    const byId = new Map<string, CommentWithAuthor>();
    const children = new Map<string, CommentWithAuthor[]>();

    comments.forEach((c) => {
      byId.set(c.id, c);
      if (c.parent_comment_id) {
        const list = children.get(c.parent_comment_id) ?? [];
        list.push(c);
        children.set(c.parent_comment_id, list);
      }
    });

    const topLevel = comments.filter((c) => !c.parent_comment_id || (c.depth ?? 0) === 0);

    // 상위 댓글은 최신순, 답글은 오래된 순
    topLevel.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    const result: CommentWithAuthor[] = [];
    topLevel.forEach((parent) => {
      result.push(parent);
      const childList = children.get(parent.id);
      if (childList && childList.length) {
        childList.sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
        result.push(...childList);
      }
    });

    return result;
  })();

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <p className="text-lg text-gray-500">로딩 중...</p>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <p className="text-center text-gray-500">게시글을 찾을 수 없습니다.</p>
        <div className="text-center mt-4">
          <Link to="/">
            <Button>홈으로 돌아가기</Button>
          </Link>
        </div>
      </div>
    );
  }

  const isAuthor = user?.id === post.author_id;
  const displayName = author?.nickname || post.author_email;
  const likeText =
    likesCount > 0 ? `${likesCount}명이 좋아합니다` : '첫 번째 좋아요를 눌러보세요';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="mb-6">
        <Link to="/">
          <Button variant="outline">← 목록으로</Button>
        </Link>
      </div>

      <article className="bg-white rounded-xl shadow-sm border overflow-hidden">
        {/* 헤더 */}
        <header className="p-8 border-b bg-gray-50/80">
          <div className="flex items-center gap-2 mb-4">
            {!post.is_public && (
              <span className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-xs font-semibold">
                🔒 비공개
              </span>
            )}
            <span className="text-sm text-gray-500">조회수 {post.view_count ?? 0}</span>
          </div>

          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-6">{post.title}</h1>

          {/* 작성자 정보 */}
          <div className="flex items-center gap-3 mb-4">
            <Avatar className="h-10 w-10">
              {author?.avatar_url ? (
                <AvatarImage src={author.avatar_url} alt={displayName} />
              ) : (
                <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-400 text-white text-sm font-bold">
                  {displayName?.[0]?.toUpperCase() ?? '?'}
                </AvatarFallback>
              )}
            </Avatar>
            <div>
              <p className="font-medium text-gray-900">{displayName}</p>
              <time className="text-sm text-gray-500" dateTime={post.created_at}>
                {formatDetailDate(post.created_at)}
              </time>
            </div>
          </div>

          {/* 태그 */}
          {post.tags && post.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {post.tags.map((tag, i) => (
                <span
                  key={i}
                  className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </header>

        {/* 본문 (에디터 내용) */}
        <div className="p-8">
          <div
            className="
              [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mt-6 [&_h1]:mb-4 [&_h1]:first:mt-0
              [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-5 [&_h2]:mb-3
              [&_h3]:text-lg [&_h3]:font-bold [&_h3]:mt-4 [&_h3]:mb-2
              [&_p]:mb-4 [&_p]:leading-relaxed [&_p]:text-gray-800
              [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-4 [&_ul]:space-y-1
              [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-4 [&_ol]:space-y-1
              [&_pre]:bg-gray-100 [&_pre]:rounded-lg [&_pre]:p-4 [&_pre]:overflow-x-auto [&_pre]:mb-4
              [&_code]:bg-gray-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-sm
              [&_pre_code]:bg-transparent [&_pre_code]:p-0
              [&_blockquote]:border-l-4 [&_blockquote]:border-gray-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_blockquote]:my-4
              [&_a]:text-blue-600 [&_a]:underline [&_a]:hover:text-blue-800
            "
          >
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{post.content}</ReactMarkdown>
          </div>
        </div>

        {/* 하단 버튼 */}
        <div className="px-8 pb-8 pt-4 border-t flex flex-wrap items-center gap-3">
          <Button
            variant={isLiked ? 'default' : 'outline'}
            size="sm"
            onClick={async () => {
              setLikeAnimating(true);
              await toggleLike();
              setTimeout(() => setLikeAnimating(false), 200);
            }}
            disabled={likeLoading}
            className="gap-2"
          >
            <Heart
              className={`h-5 w-5 transition-transform duration-150 ${
                isLiked ? 'text-red-500 fill-red-500' : 'text-gray-400'
              } ${likeAnimating ? 'scale-125' : ''}`}
              aria-hidden
            />
            <span className="text-sm font-medium text-gray-700">{likeText}</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleShare} className="gap-2">
            <Share2 className="h-4 w-4" aria-hidden />
            공유
          </Button>

          {isAuthor && (
            <>
              <Link to={`/post/${id}/edit`}>
                <Button variant="outline" size="sm" className="gap-2">
                  <Pencil className="h-4 w-4" aria-hidden />
                  수정
                </Button>
              </Link>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setDeleteModalOpen(true)}
                className="gap-2"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
                삭제
              </Button>
            </>
          )}
        </div>

        {/* 댓글 섹션 */}
        <div className="px-8 pb-8 pt-6 border-t bg-gray-50/60">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">댓글</h2>

          {/* 댓글 입력 영역 */}
          {!user ? (
            <div className="flex items-center justify-between gap-4 p-4 mb-6 rounded-lg border bg-white">
              <p className="text-sm text-gray-600">
                댓글을 쓰려면 <span className="font-semibold">로그인</span>이 필요합니다.
              </p>
              <Button size="sm" onClick={() => navigate('/login')}>
                로그인하러 가기
              </Button>
            </div>
          ) : (
            <div className="mb-6 rounded-lg border bg-white p-4">
              <div className="flex items-start gap-3">
                <Avatar className="h-9 w-9">
                  {author?.avatar_url ? (
                    <AvatarImage src={author.avatar_url} alt={displayName} />
                  ) : (
                    <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-400 text-white text-sm font-bold">
                      {user.email?.[0]?.toUpperCase() ?? '?'}
                    </AvatarFallback>
                  )}
                </Avatar>
                <div className="flex-1">
                  <textarea
                    ref={commentTextareaRef}
                    value={commentInput}
                    onChange={(e) => {
                      setCommentInput(e.target.value);
                      autoResizeTextarea(e.currentTarget);
                    }}
                    placeholder="댓글을 입력해주세요."
                    className="w-full text-sm border-none focus:ring-0 resize-none min-h-[60px] max-h-60 bg-transparent"
                    maxLength={1000}
                    disabled={commentSubmitting}
                  />
                  <div className="mt-2 flex items-center justify-between">
                    <span
                      className={`text-xs ${
                        commentInput.length > 900 ? 'text-red-500' : 'text-gray-400'
                      }`}
                    >
                      {commentInput.length}/1000자
                    </span>
                    <Button
                      size="sm"
                      onClick={handleSubmitComment}
                      disabled={commentSubmitting || !commentInput.trim()}
                    >
                      {commentSubmitting ? '작성 중...' : '댓글 작성'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 댓글 목록 */}
          <div className="space-y-4">
            {commentsLoading && comments.length === 0 ? (
              <p className="text-sm text-gray-500">댓글을 불러오는 중입니다...</p>
            ) : comments.length === 0 ? (
              <p className="text-sm text-gray-500">첫 댓글을 남겨보세요.</p>
            ) : (
              threadedComments.map((comment) => {
                const isMyComment = user?.id === comment.user_id;
                const commentAuthorName =
                  comment.author?.nickname || comment.author?.email || '알 수 없음';

                const isEditing = editingCommentId === comment.id && !comment.is_deleted;
                const isReply = !!comment.parent_comment_id && (comment.depth ?? 0) >= 1;

                return (
                  <div
                    key={comment.id}
                    className={`rounded-lg border bg-white px-4 py-3 text-sm ${
                      isReply ? 'ml-8 pl-4 border-l-2 border-gray-200' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Avatar className="h-8 w-8">
                        {comment.author?.avatar_url ? (
                          <AvatarImage
                            src={comment.author.avatar_url}
                            alt={commentAuthorName}
                          />
                        ) : (
                          <AvatarFallback className="bg-gradient-to-br from-blue-400 to-purple-400 text-white text-xs font-bold">
                            {commentAuthorName[0]?.toUpperCase() ?? '?'}
                          </AvatarFallback>
                        )}
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-900">
                              {commentAuthorName}
                            </span>
                            <span className="text-xs text-gray-400">
                              {formatRelativeTime(comment.created_at)}
                            </span>
                          </div>
                          {isMyComment && !comment.is_deleted && (
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={handleSaveEditComment}
                                    className="text-blue-600 hover:underline"
                                  >
                                    저장
                                  </button>
                                  <button
                                    type="button"
                                    onClick={handleCancelEditComment}
                                    className="hover:underline"
                                  >
                                    취소
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditComment(comment)}
                                    className="hover:underline"
                                  >
                                    수정
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteComment(comment.id)}
                                    className="hover:underline text-red-500 disabled:text-red-300"
                                    disabled={deletingCommentId === comment.id}
                                  >
                                    {deletingCommentId === comment.id ? '삭제 중...' : '삭제'}
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="mt-2">
                          {comment.is_deleted ? (
                            <p className="text-xs text-gray-400 italic">
                              삭제된 댓글입니다.
                            </p>
                          ) : isEditing ? (
                            <textarea
                              ref={editTextareaRef}
                              value={editingContent}
                              onChange={(e) => {
                                setEditingContent(e.target.value);
                                autoResizeTextarea(e.currentTarget);
                              }}
                              className="w-full text-sm border rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none min-h-[60px] max-h-60"
                              maxLength={1000}
                            />
                          ) : (
                            <p className="whitespace-pre-wrap text-gray-800">
                              {comment.content}
                            </p>
                          )}
                        </div>

                        {!comment.is_deleted && (
                          <>
                            <div className="mt-2 flex items-center gap-3 text-xs text-gray-500">
                              <button
                                type="button"
                                className="flex items-center gap-1 hover:text-red-500 transition-colors"
                                onClick={() =>
                                  toast.info('댓글 좋아요 기능은 곧 제공될 예정입니다.')
                                }
                              >
                                <Heart className="w-3 h-3" />
                                <span>좋아요</span>
                                <span className="text-gray-400">0</span>
                              </button>
                              <button
                                type="button"
                                className="hover:text-blue-500 transition-colors"
                                onClick={() => handleReplyClick(comment, commentAuthorName)}
                              >
                                답글
                              </button>
                            </div>

                            {replyingToId === comment.id && (
                              <div className="mt-3 ml-8">
                                <textarea
                                  ref={replyTextareaRef}
                                  value={replyContent}
                                  onChange={(e) => {
                                    setReplyContent(e.target.value);
                                    autoResizeTextarea(e.currentTarget);
                                  }}
                                  placeholder={`@${commentAuthorName} 에게 답글을 입력해주세요.`}
                                  className="w-full text-xs border rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none min-h-[50px] max-h-40 bg-white"
                                  maxLength={1000}
                                  disabled={replySubmitting}
                                />
                                <div className="mt-1 flex items-center justify-between">
                                  <span
                                    className={`text-[11px] ${
                                      replyContent.length > 900
                                        ? 'text-red-500'
                                        : 'text-gray-400'
                                    }`}
                                  >
                                    {replyContent.length}/1000자
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <Button
                                      variant="outline"
                                      size="xs"
                                      onClick={() => {
                                        setReplyingToId(null);
                                        setReplyContent('');
                                        autoResizeTextarea(replyTextareaRef.current);
                                      }}
                                      disabled={replySubmitting}
                                    >
                                      취소
                                    </Button>
                                    <Button
                                      size="xs"
                                      onClick={handleSubmitReply}
                                      disabled={replySubmitting || !replyContent.trim()}
                                    >
                                      {replySubmitting ? '작성 중...' : '답글 작성'}
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* 댓글 더보기 */}
          {hasMoreComments && comments.length > 0 && (
            <div className="mt-4 text-center">
              <Button
                variant="outline"
                size="sm"
                onClick={handleLoadMoreComments}
                disabled={commentsLoading}
              >
                {commentsLoading ? '불러오는 중...' : '댓글 더보기'}
              </Button>
            </div>
          )}
        </div>
      </article>

      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent showClose={false}>
          <DialogHeader>
            <DialogTitle>게시글 삭제</DialogTitle>
            <DialogDescription>정말 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              disabled={deleteLoading}
            >
              취소
            </Button>
            <Button variant="destructive" onClick={handleDeleteConfirm} disabled={deleteLoading}>
              {deleteLoading ? '삭제 중...' : '삭제'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
