import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import type { Post, Profile } from '@/types';

interface PostWithStats extends Post {
  likes_count: number;
  comments_count: number;
}

export function UserPage() {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<PostWithStats[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('id, email, nickname, bio, avatar_url, email_public, created_at, updated_at')
          .eq('id', id)
          .single();

        if (cancelled) return;
        if (profileError || !profileData) {
          setProfile(null);
          setPosts([]);
          setLoading(false);
          return;
        }

        setProfile(profileData as Profile);

        const { data: postsData, error: postsError } = await supabase
          .from('posts')
          .select('*')
          .eq('author_id', id)
          .eq('is_public', true)
          .order('created_at', { ascending: false })
          .limit(50);

        if (cancelled) return;
        if (postsError) {
          setPosts([]);
          setLoading(false);
          return;
        }

        const postsWithStats = await Promise.all(
          (postsData || []).map(async (post: Post) => {
            const [likesRes, commentsRes] = await Promise.all([
              supabase.from('likes').select('id', { count: 'exact', head: true }).eq('post_id', post.id),
              supabase.from('comments').select('id', { count: 'exact', head: true }).eq('post_id', post.id),
            ]);
            return {
              ...post,
              likes_count: likesRes.count ?? 0,
              comments_count: commentsRes.count ?? 0,
            };
          })
        );
        setPosts(postsWithStats as PostWithStats[]);
      } catch {
        if (!cancelled) {
          setProfile(null);
          setPosts([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center text-muted-foreground">
        로딩 중...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center text-muted-foreground">
        사용자를 찾을 수 없습니다.
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-center gap-4 mb-8 p-4 rounded-lg border bg-white">
        <Avatar className="h-16 w-16">
          <AvatarImage src={profile.avatar_url} />
          <AvatarFallback className="text-xl">
            {(profile.nickname || profile.email || '?').charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div>
          <h1 className="text-xl font-semibold text-gray-900">{profile.nickname}</h1>
          {profile.bio && <p className="text-sm text-muted-foreground mt-1">{profile.bio}</p>}
        </div>
      </div>

      <h2 className="text-lg font-medium text-gray-800 mb-4">작성한 글</h2>
      {posts.length === 0 ? (
        <p className="text-muted-foreground text-sm">작성한 글이 없습니다.</p>
      ) : (
        <ul className="space-y-4">
          {posts.map((post) => (
            <li key={post.id}>
              <Link
                to={`/post/${post.id}`}
                className="block p-4 rounded-lg border bg-white hover:bg-gray-50 transition"
              >
                <h3 className="font-medium text-gray-900">{post.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  좋아요 {post.likes_count} · 댓글 {post.comments_count}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
