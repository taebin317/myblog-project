# 디버깅 가이드

## 현재 상황
브라우저에 아무것도 표시되지 않는 문제 해결 중입니다.

## 확인 단계

### 1. 브라우저 새로고침
- `Ctrl + Shift + R` (Windows/Linux) 또는 `Cmd + Shift + R` (Mac)으로 강력 새로고침

### 2. 브라우저 개발자 도구 확인
1. `F12` 키를 눌러 개발자 도구 열기
2. **Console** 탭 확인
   - 빨간색 에러 메시지가 있는지 확인
   - 에러가 있다면 메시지를 복사해서 알려주세요

### 3. 간단한 테스트
`src/main.tsx` 파일을 임시로 수정해서 테스트:

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
// import App from './App.tsx'
import App from './App.test.tsx'  // 테스트 컴포넌트 사용

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

### 4. 환경 변수 확인
브라우저 콘솔에서 다음을 입력해보세요:
```javascript
console.log(import.meta.env)
```

### 5. 네트워크 탭 확인
1. 개발자 도구의 **Network** 탭 열기
2. 페이지 새로고침
3. 빨간색으로 표시된 실패한 리소스가 있는지 확인

## 가능한 원인

1. **환경 변수 미로드**
   - Vite는 .env 파일을 자동으로 로드하지만, 서버 재시작이 필요할 수 있습니다
   - 해결: 터미널에서 `Ctrl + C`로 서버 중지 후 `npm run dev` 재실행

2. **Supabase 초기화 에러**
   - 환경 변수가 제대로 로드되지 않으면 supabase 클라이언트 초기화 실패
   - 현재는 에러가 발생해도 앱이 크래시되지 않도록 수정됨

3. **Import 에러**
   - 모듈 import 경로가 잘못되었을 수 있음
   - 브라우저 콘솔에 import 에러가 표시됨

4. **React Router 문제**
   - BrowserRouter 초기화 에러
   - 경로 설정 문제

## 다음 단계

위 확인 사항을 체크한 후에도 문제가 해결되지 않으면 다음 정보를 알려주세요:
1. 브라우저 콘솔의 에러 메시지 (있다면)
2. 네트워크 탭의 실패한 리소스 (있다면)
3. 화면에 보이는 것 (완전히 빈 화면인지, 로딩 중인지 등)
