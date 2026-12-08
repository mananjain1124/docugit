import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { GitBranch, Eye, EyeOff, ArrowRight } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState('editor');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isRegister) {
        await register(username, email, password, role);
        toast.success('Account created!');
      } else {
        await login(email, password);
        toast.success('Welcome back!');
      }
      navigate('/');
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.details?.[0]?.message ||
        'Authentication failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (demoEmail, demoPass) => {
    setIsRegister(false);
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="og-page-canvas min-h-screen bg-[#F0F0F5] flex items-center justify-center p-4 relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle showLabel />
      </div>
      <div className="w-full max-w-md space-y-6 animate-fade-in">
        {/* Brand Header */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#403F5E] text-[#E9E5FF] mb-3 shadow-card">
            <GitBranch className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-[#36364A] tracking-tight">
            Office<span className="text-[#403F5E]">Git</span>
          </h1>
          <p className="text-sm text-[#9292A5] mt-1">
            Git-inspired document management &amp; collaboration
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-7 shadow-card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold text-[#36364A]">
              {isRegister ? 'Create your account' : 'Sign in to workspace'}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E9E5FF] text-[#403F5E]">
              v1.0
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label className="block text-xs font-semibold text-[#36364A] mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  minLength={3}
                  maxLength={30}
                  placeholder="johndoe"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] placeholder-[#9292A5] focus:outline-none focus:border-[#A69AEF]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#36364A] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] placeholder-[#9292A5] focus:outline-none focus:border-[#A69AEF]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#36364A] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 pr-10 bg-white border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] placeholder-[#9292A5] focus:outline-none focus:border-[#A69AEF]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9292A5] hover:text-[#36364A]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {isRegister && (
              <div>
                <label className="block text-xs font-semibold text-[#36364A] mb-1.5">
                  Default Workspace Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] focus:outline-none focus:border-[#A69AEF]"
                >
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                  <option value="approver">Approver</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-[#403F5E] hover:bg-[#36354F] disabled:opacity-50 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {loading ? (
                'Authenticating...'
              ) : (
                <>
                  <span>{isRegister ? 'Create Account' : 'Sign In'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#E3E3EA] text-center">
            <button
              type="button"
              onClick={() => setIsRegister(!isRegister)}
              className="text-xs font-semibold text-[#403F5E] hover:underline"
            >
              {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Register"}
            </button>
          </div>
        </div>

        {/* Demo Accounts Box */}
        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-4 shadow-card">
          <p className="text-[11px] font-semibold text-[#9292A5] text-center mb-2.5">
            Seeded Demo Accounts (click to autofill)
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {[
              { label: 'Admin', email: 'admin@officegit.com', pass: 'admin123' },
              { label: 'Editor', email: 'editor@officegit.com', pass: 'editor123' },
              { label: 'Approver', email: 'approver@officegit.com', pass: 'approver123' },
              { label: 'Viewer', email: 'viewer@officegit.com', pass: 'viewer123' },
            ].map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => quickFill(acc.email, acc.pass)}
                className="text-left px-3 py-2 rounded-xl border border-[#E3E3EA] hover:bg-[#E9E5FF]/50 hover:border-[#A69AEF] transition-colors"
              >
                <p className="font-semibold text-[#36364A]">{acc.label}</p>
                <p className="text-[10px] text-[#9292A5] truncate">{acc.email}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
