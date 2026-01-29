# MyBlog 프로젝트 AI 가이드

이 문서는 MyBlog 프로젝트에서 AI 어시스턴트가 따라야 할 규칙과 가이드라인을 정의합니다.

## 프로젝트 개요

- **프레임워크**: React + Vite + TypeScript
- **UI 라이브러리**: shadcn/ui
- **스타일링**: Tailwind CSS

## 개발 규칙

### 1. UI 디자인

- **shadcn/ui 우선 사용**: 모든 UI 컴포넌트는 shadcn/ui를 적극적으로 활용합니다.
- 커스텀 컴포넌트가 필요한 경우에도 shadcn/ui 컴포넌트를 기반으로 확장합니다.
- shadcn/ui의 디자인 시스템과 일관성을 유지합니다.

### 2. 컴포넌트 추가

- **터미널 명령어 사용**: shadcn/ui 컴포넌트는 반드시 터미널 명령어를 통해 추가합니다.
- 명령어 형식:
  ```bash
  npx shadcn@latest add [컴포넌트명]
  ```
- 예시:
  ```bash
  npx shadcn@latest add button
  npx shadcn@latest add card
  npx shadcn@latest add dialog
  ```

### 3. 파일 구조

- UI 컴포넌트: `src/components/ui/`
- 커스텀 컴포넌트: `src/components/`
- 유틸리티: `src/lib/`
- 페이지 컴포넌트: `src/pages/` (필요시)

### 4. 코딩 규칙

- **TypeScript 사용**: 모든 파일에 타입을 명확히 정의합니다.
- **함수형 컴포넌트**: React 함수형 컴포넌트를 사용합니다.
- **명명 규칙**:
  - 컴포넌트: PascalCase (예: `BlogPost.tsx`)
  - 함수/변수: camelCase (예: `fetchBlogPosts`)
  - 상수: UPPER_SNAKE_CASE (예: `API_BASE_URL`)

### 5. 스타일링

- Tailwind CSS 유틸리티 클래스를 우선 사용합니다.
- `cn()` 유틸리티 함수로 조건부 클래스를 관리합니다.
- 커스텀 CSS는 최소화하고, 필요한 경우 `index.css`에 추가합니다.

## 작업 프로세스

### 새로운 기능 추가 시

1. 필요한 shadcn/ui 컴포넌트를 터미널 명령어로 설치
2. 컴포넌트 구조 설계
3. TypeScript 인터페이스 정의
4. 컴포넌트 구현
5. 스타일링 적용 (Tailwind CSS)
6. 테스트 및 검증

### UI 컴포넌트 사용 예시

```tsx
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export function BlogCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>블로그 제목</CardTitle>
      </CardHeader>
      <CardContent>
        <p>블로그 내용...</p>
        <Button>더 읽기</Button>
      </CardContent>
    </Card>
  );
}
```

## 참고사항

- 컴포넌트 추가 전 `components.json` 설정을 확인합니다.
- shadcn/ui 공식 문서를 참고합니다: https://ui.shadcn.com
- 접근성(a11y)을 고려하여 개발합니다.
