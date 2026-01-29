export interface Profile {
  id: string;
  email: string;
  nickname: string;
  bio?: string;
  avatar_url?: string;
  email_public?: boolean;
  created_at: string;
  updated_at: string;
}

export interface Post {
  id: string;
  title: string;
  content: string;
  author_id: string;
  author_email: string;
  author?: Profile;
  tags?: string[];
  is_public: boolean;
  slug: string;
  view_count: number;
  created_at: string;
  updated_at: string;
  likes_count?: number;
  comments_count?: number;
  thumbnail_url?: string;
}

export interface Like {
  id: string;
  post_id: string;
  user_id: string;
  created_at: string;
}

export interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  updated_at: string;
   parent_comment_id?: string | null;
   depth?: number;
  is_deleted?: boolean;
  deleted_at?: string | null;
  author?: Profile;
}

export interface SignUpData {
  email: string;
  password: string;
  nickname: string;
  bio?: string;
}
