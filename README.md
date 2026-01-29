# MyBlog

React + Vite + TypeScript + Supabase로 만든 블로그 애플리케이션입니다.

## 기능

- ✨ 사용자 회원가입 및 로그인
- 📝 블로그 게시글 작성, 조회, 삭제
- 👤 마이페이지 (내가 작성한 게시글 목록)
- 🎨 Tailwind CSS + shadcn/ui로 구현된 모던한 UI
- 🔐 Supabase 인증 및 데이터베이스

## 기술 스택

- **Frontend**: React 19, TypeScript, Vite
- **Routing**: React Router v6
- **Styling**: Tailwind CSS, shadcn/ui
- **Backend**: Supabase (Authentication, Database)

## 프로젝트 구조

```
myblog/
├── src/
│   ├── components/
│   │   ├── ui/           # shadcn/ui 컴포넌트
│   │   ├── Layout.tsx    # 레이아웃 컴포넌트
│   │   └── Navbar.tsx    # 네비게이션 바
│   ├── contexts/
│   │   └── AuthContext.tsx  # 인증 컨텍스트
│   ├── lib/
│   │   ├── supabase.ts   # Supabase 클라이언트
│   │   └── utils.ts      # 유틸리티 함수
│   ├── pages/
│   │   ├── HomePage.tsx       # 메인 페이지
│   │   ├── PostDetailPage.tsx # 게시글 상세 페이지
│   │   ├── WritePage.tsx      # 글쓰기 페이지
│   │   ├── LoginPage.tsx      # 로그인 페이지
│   │   ├── SignupPage.tsx     # 회원가입 페이지
│   │   └── MyPage.tsx         # 마이페이지
│   ├── types/
│   │   └── index.ts      # TypeScript 타입 정의
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── .env                  # 환경 변수 (Git에 포함 안 됨)
├── .env.example          # 환경 변수 예시
└── package.json
```

## 설치 및 실행

### 1. 의존성 설치

```bash
npm install
```

### 2. Supabase 설정

1. [Supabase](https://supabase.com)에서 새 프로젝트를 생성합니다.
2. 프로젝트 설정에서 API URL과 anon key를 복사합니다.
3. `.env` 파일을 생성하고 다음과 같이 설정합니다:

```env
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Supabase 데이터베이스 테이블 생성

Supabase SQL Editor에서 다음 SQL을 실행하여 테이블을 생성합니다:

```sql
-- posts 테이블 생성
CREATE TABLE posts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_email TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Row Level Security (RLS) 활성화
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;

-- 모든 사용자가 게시글을 읽을 수 있도록 설정
CREATE POLICY "Anyone can read posts" ON posts
  FOR SELECT USING (true);

-- 로그인한 사용자만 게시글 작성 가능
CREATE POLICY "Authenticated users can create posts" ON posts
  FOR INSERT WITH CHECK (auth.uid() = author_id);

-- 작성자만 자신의 게시글 수정 가능
CREATE POLICY "Authors can update their own posts" ON posts
  FOR UPDATE USING (auth.uid() = author_id);

-- 작성자만 자신의 게시글 삭제 가능
CREATE POLICY "Authors can delete their own posts" ON posts
  FOR DELETE USING (auth.uid() = author_id);

-- updated_at 자동 업데이트 함수
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- updated_at 자동 업데이트 트리거
CREATE TRIGGER update_posts_updated_at
  BEFORE UPDATE ON posts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
```

### 4. 개발 서버 실행

```bash
npm run dev
```

브라우저에서 `http://localhost:5173`으로 접속합니다.

## 페이지 구성

### 1. 메인 페이지 (`/`)
- 모든 게시글 목록 표시
- 최신 게시글부터 내림차순으로 정렬

### 2. 게시글 상세 페이지 (`/post/:id`)
- 게시글의 전체 내용 표시
- 작성자인 경우 삭제 버튼 표시

### 3. 글쓰기 페이지 (`/write`)
- 새 게시글 작성
- 로그인 필요

### 4. 로그인 페이지 (`/login`)
- 이메일/비밀번호로 로그인

### 5. 회원가입 페이지 (`/signup`)
- 이메일/비밀번호/사용자 이름으로 회원가입
- 이메일 인증 필요

### 6. 마이페이지 (`/mypage`)
- 내 프로필 정보 표시
- 내가 작성한 게시글 목록
- 로그인 필요

## 네비게이션 바

### 로그인 전
- `myblog` 로고 (홈으로 이동)
- 로그인 버튼
- 회원가입 버튼

### 로그인 후
- `myblog` 로고 (홈으로 이동)
- 글쓰기 버튼
- 프로필 정보 (마이페이지로 이동)
- 로그아웃 버튼

## 빌드

```bash
npm run build
```

빌드된 파일은 `dist/` 폴더에 생성됩니다.

## 라이센스

MIT
