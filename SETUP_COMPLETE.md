# 🎉 MyBlog 설정 완료!

블로그 기본 구조가 성공적으로 생성되었습니다.

## ✅ 완료된 작업

### 1. Supabase 연결
- ✅ Supabase 클라이언트 설정 완료
- ✅ 환경 변수 파일 생성 (.env)
- ✅ posts 테이블 생성 완료
- ✅ Row Level Security (RLS) 정책 설정 완료

### 2. 페이지 생성
- ✅ **메인 페이지** (`/`): 모든 게시글 목록 표시
- ✅ **상세 페이지** (`/post/:id`): 게시글 상세 내용
- ✅ **글쓰기 페이지** (`/write`): 새 게시글 작성
- ✅ **로그인 페이지** (`/login`): 로그인
- ✅ **회원가입 페이지** (`/signup`): 회원가입
- ✅ **마이페이지** (`/mypage`): 내 프로필 및 작성한 게시글

### 3. 네비게이션 바
- ✅ 왼쪽에 'myblog' 로고
- ✅ 로그인 전: "로그인", "회원가입" 버튼
- ✅ 로그인 후: "글쓰기", 프로필 정보, "로그아웃" 버튼

### 4. 추가 기능
- ✅ 인증 컨텍스트 (AuthContext) 구현
- ✅ 보호된 라우트 (로그인 필요한 페이지)
- ✅ Tailwind CSS + shadcn/ui 컴포넌트
- ✅ TypeScript 타입 정의

## 🚀 실행 방법

### 개발 서버 시작
```bash
npm run dev
```

브라우저에서 http://localhost:5173 접속

## 📊 데이터베이스 구조

### posts 테이블
| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| id | UUID | 기본 키 (자동 생성) |
| title | TEXT | 게시글 제목 |
| content | TEXT | 게시글 내용 |
| author_id | UUID | 작성자 ID (auth.users 참조) |
| author_email | TEXT | 작성자 이메일 |
| created_at | TIMESTAMPTZ | 생성 시간 |
| updated_at | TIMESTAMPTZ | 수정 시간 |

### RLS 정책
- 모든 사용자: 게시글 읽기 가능
- 로그인한 사용자: 게시글 작성 가능
- 작성자만: 자신의 게시글 수정/삭제 가능

## 🎨 사용된 기술

### Frontend
- React 19
- TypeScript
- Vite
- React Router v6
- Tailwind CSS
- shadcn/ui

### Backend
- Supabase
  - Authentication (이메일/비밀번호)
  - PostgreSQL Database
  - Row Level Security

### 설치된 shadcn/ui 컴포넌트
- Button
- Card
- Input
- Label
- Textarea
- Avatar
- Dropdown Menu

## 📝 다음 단계

1. **회원가입**: `/signup` 페이지에서 계정 생성
2. **로그인**: `/login` 페이지에서 로그인
3. **게시글 작성**: 로그인 후 "글쓰기" 버튼 클릭
4. **게시글 보기**: 메인 페이지에서 게시글 클릭

## 🔧 커스터마이징

### 스타일 변경
- `src/index.css`: 전역 스타일
- Tailwind CSS 클래스 수정으로 쉬운 커스터마이징

### 기능 추가
- `src/pages/`: 새 페이지 추가
- `src/components/`: 새 컴포넌트 추가
- `src/App.tsx`: 라우트 추가

## 📚 참고 문서

- [Supabase 공식 문서](https://supabase.com/docs)
- [React Router 문서](https://reactrouter.com)
- [shadcn/ui 컴포넌트](https://ui.shadcn.com)
- [Tailwind CSS 문서](https://tailwindcss.com/docs)

---

**즐거운 블로깅 되세요! 🎉**
