import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export function LoginPage() {
  const { signIn, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);

  // 보호된 페이지에서 리디렉션된 경우 토스트 메시지 표시
  useEffect(() => {
    const returnUrl = sessionStorage.getItem('returnUrl');
    if (returnUrl) {
      toast.info('로그인이 필요합니다.');
    }
  }, []);

  // 이미 로그인된 경우 메인 페이지로 리디렉션
  useEffect(() => {
    if (user) {
      const returnUrl = sessionStorage.getItem('returnUrl');
      sessionStorage.removeItem('returnUrl');
      navigate(returnUrl || '/');
    }
  }, [user, navigate]);

  const validateForm = () => {
    if (!email.trim()) {
      toast.error('이메일을 입력해주세요.');
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      toast.error('올바른 이메일 형식이 아닙니다.');
      return false;
    }

    if (!password) {
      toast.error('비밀번호를 입력해주세요.');
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    try {
      // signIn 함수에 rememberMe 옵션 전달
      await signIn(email, password, rememberMe);
      
      toast.success('로그인되었습니다!');
      
      // 원래 가려던 페이지로 리디렉션
      const returnUrl = sessionStorage.getItem('returnUrl');
      sessionStorage.removeItem('returnUrl');
      navigate(returnUrl || '/');
    } catch (err: any) {
      console.error('로그인 실패:', err);
      
      // Supabase 에러 메시지 처리
      if (err.message?.includes('Invalid login credentials')) {
        toast.error('이메일 또는 비밀번호가 틀렸습니다.');
      } else if (err.message?.includes('Email not confirmed')) {
        toast.error('이메일 인증이 필요합니다. 이메일을 확인해주세요.');
      } else {
        toast.error('이메일 또는 비밀번호가 틀렸습니다.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">로그인</h1>
          <p className="text-gray-600">myblog에 오신 것을 환영합니다</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 이메일 */}
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
              이메일 주소
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              placeholder="email@example.com"
              disabled={loading}
              autoComplete="email"
            />
          </div>

          {/* 비밀번호 */}
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
              비밀번호
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              placeholder="비밀번호를 입력해주세요"
              disabled={loading}
              autoComplete="current-password"
            />
          </div>

          {/* 로그인 상태 유지 체크박스 */}
          <div className="flex items-center">
            <input
              id="rememberMe"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
              disabled={loading}
            />
            <label 
              htmlFor="rememberMe" 
              className="ml-2 text-sm text-gray-700 cursor-pointer select-none"
            >
              로그인 상태 유지
            </label>
          </div>

          {/* 로그인 버튼 */}
          <Button 
            type="submit" 
            className="w-full py-6 text-base font-semibold" 
            disabled={loading}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle 
                    className="opacity-25" 
                    cx="12" 
                    cy="12" 
                    r="10" 
                    stroke="currentColor" 
                    strokeWidth="4" 
                    fill="none" 
                  />
                  <path 
                    className="opacity-75" 
                    fill="currentColor" 
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" 
                  />
                </svg>
                로그인 중...
              </span>
            ) : (
              '로그인'
            )}
          </Button>
        </form>

        {/* 추가 링크들 */}
        <div className="mt-6 space-y-3">
          {/* 비밀번호 찾기 (선택사항) */}
          <div className="text-center">
            <button
              type="button"
              className="text-sm text-gray-600 hover:text-gray-800 hover:underline transition"
              onClick={() => toast.info('비밀번호 찾기 기능은 준비 중입니다.')}
            >
              비밀번호를 잊으셨나요?
            </button>
          </div>

          {/* 회원가입 링크 */}
          <div className="text-center pt-3 border-t">
            <p className="text-sm text-gray-600">
              계정이 없으신가요?{' '}
              <Link 
                to="/signup" 
                className="text-blue-600 hover:text-blue-700 font-semibold hover:underline transition"
              >
                회원가입
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
