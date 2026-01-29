import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import type { Post, Profile } from '@/types';

interface PostWithAuthor extends Post {
  author?: Profile;
}

/** 검색어를 이스케이프하여 ilike 패턴에서 리터럴로 처리 (%, _) */
function escapeIlike(term: string): string {
  return term.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

/** 텍스트에서 검색어를 노란 형광펜으로 강조한 React 노드 배열 반환 */
function highlightText(text: string, term: string): React.ReactNode[] {
  if (!term.trim()) return [text];
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(escaped, 'gi');
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;
  const str = String(text);
  let match: RegExpExecArray | null;
  while ((match = re.exec(str)) !== null) {
    nodes.push(str.slice(lastIndex, match.index));
    nodes.push(
      <mark key={key++} className="bg-yellow-200 rounded px-0.5">
        {match[0]}
      </mark>
    );
    lastIndex = match.index + match[0].length;
  }
  nodes.push(str.slice(lastIndex));
  return nodes;
}

export function SearchPage() {
  const [searchParams] = useSearchParams();
  const q = searchParams.get('q')?.trim() ?? '';
  const [posts, setPosts] = useState<PostWithAuthor[]>([]);
  const [authors, setAuthors] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!q) {
      setPosts([]);
      setAuthors([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    const escaped = escapeIlike(q);
    const pattern = `%${escaped}%`;

    (async () => {
      try {
        const [titleRes, contentRes, profilesRes] = await Promise.all([
          supabase
            .from('posts')
            .select(
              `
              *,
              author:profiles!posts_author_id_fkey(id, nickname, avatar_url, email)
            `
            )
            .eq('is_public', true)
            .ilike('title', pattern)
            .order('created_at', { ascending: false })
            .limit(50),
          supabase
            .from('posts')
            .select(
              `
              *,
              author:profiles!posts_author_id_fkey(id, nickname, avatar_url, email)
            `
            )
            .eq('is_public', true)
            .ilike('content', pattern)
            .order('created_at', { ascending: false })
            .limit(50),
          supabase
            .from('profiles')
            .select('id, email, nickname, bio, avatar_url, email_public, created_at, updated_at')
            .ilike('nickname', pattern)
            .limit(50),
        ]);

        if (cancelled) return;
        if (profilesRes.error) throw profilesRes.error;
        setAuthors((profilesRes.data ?? []) as Profile[]);

        const byId = new Map<string, PostWithAuthor>();
        for (const p of (titleRes.data ?? []) as PostWithAuthor[]) {
          byId.set(p.id, p);
        }
        for (const p of (contentRes.data ?? []) as PostWithAuthor[]) {
          if (!byId.has(p.id)) byId.set(p.id, p);
        }
        const merged = Array.from(byId.values()).sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        setPosts(merged.slice(0, 50));
      } catch (e) {
        if (!cancelled) {
          setPosts([]);
          setAuthors([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [q]);

  if (!q) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center text-muted-foreground">
        검색어를 입력해 주세요.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center text-muted-foreground">
        검색 중...
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">
        &quot;{q}&quot; 검색 결과
      </h1>

      {/* 글 결과 */}
      <section className="mb-10">
        <h2 className="text-lg font-medium text-gray-800 mb-4">글 결과</h2>
        {posts.length === 0 ? (
          <p className="text-muted-foreground text-sm">일치하는 글이 없습니다.</p>
        ) : (
          <ul className="space-y-4">
            {posts.map((post) => (
              <li key={post.id}>
                <Link
                  to={`/post/${post.id}`}
                  className="block p-4 rounded-lg border bg-white hover:bg-gray-50 transition"
                >
                  <h3 className="font-medium text-gray-900 mb-1">
                    {highlightText(post.title, q)}
                  </h3>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {highlightText(
                      post.content.replace(/\n/g, ' ').slice(0, 200),
                      q
                    )}
                  </p>
                  {post.author && (
                    <p className="text-xs text-muted-foreground mt-2">
                      {post.author.nickname}
                    </p>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 작성자 결과 */}
      <section>
        <h2 className="text-lg font-medium text-gray-800 mb-4">작성자 결과</h2>
        {authors.length === 0 ? (
          <p className="text-muted-foreground text-sm">일치하는 작성자가 없습니다.</p>
        ) : (
          <ul className="space-y-3">
            {authors.map((profile) => (
              <li key={profile.id}>
                <Link
                  to={`/user/${profile.id}`}
                  className="flex items-center gap-3 p-3 rounded-lg border bg-white hover:bg-gray-50 transition"
                >
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={profile.avatar_url} />
                    <AvatarFallback>
                      {(profile.nickname || profile.email || '?').charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium text-gray-900">
                      {highlightText(profile.nickname, q)}
                    </p>
                    {profile.bio && (
                      <p className="text-sm text-muted-foreground line-clamp-1">
                        {profile.bio}
                      </p>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
