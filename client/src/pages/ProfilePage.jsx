import { UserCircle, Shield, Mail, Info } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user } = useAuth();

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold text-[#36364A]">My Profile</h1>
          <p className="text-sm text-[#9292A5] mt-0.5">
            Account identity details synced from <span className="font-mono">/api/auth/me</span>.
          </p>
        </div>

        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-6 shadow-card space-y-6">
          {/* Header Identity Strip */}
          <div className="flex items-center gap-4 pb-5 border-b border-[#E3E3EA]">
            <div className="w-14 h-14 rounded-2xl bg-[#E9E5FF] text-[#403F5E] flex items-center justify-center text-xl font-bold">
              {(user?.username || 'U').charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#36364A]">{user?.username}</h2>
              <p className="text-xs text-[#9292A5] flex items-center gap-2 mt-0.5">
                <span>{user?.email}</span>
                <span>•</span>
                <span className="capitalize font-semibold text-[#403F5E]">{user?.role}</span>
              </p>
            </div>
          </div>

          {/* Two-Column Form Layout (Only backend-supported fields) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-[#36364A] mb-1.5 flex items-center gap-1.5">
                <UserCircle className="h-3.5 w-3.5 text-[#403F5E]" />
                Username
              </label>
              <input
                type="text"
                readOnly
                value={user?.username || ''}
                className="w-full px-3.5 py-2.5 bg-[#F0F0F5]/70 border border-[#E3E3EA] rounded-xl text-sm text-[#36364A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#36364A] mb-1.5 flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-[#403F5E]" />
                Email Address
              </label>
              <input
                type="email"
                readOnly
                value={user?.email || ''}
                className="w-full px-3.5 py-2.5 bg-[#F0F0F5]/70 border border-[#E3E3EA] rounded-xl text-sm text-[#36364A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#36364A] mb-1.5 flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-[#403F5E]" />
                Global Role
              </label>
              <input
                type="text"
                readOnly
                value={(user?.role || '').toUpperCase()}
                className="w-full px-3.5 py-2.5 bg-[#F0F0F5]/70 border border-[#E3E3EA] rounded-xl text-sm text-[#36364A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#36364A] mb-1.5">
                User ID
              </label>
              <input
                type="text"
                readOnly
                value={user?.id || user?._id || ''}
                className="w-full px-3.5 py-2.5 bg-[#F0F0F5]/70 border border-[#E3E3EA] rounded-xl text-xs font-mono text-[#9292A5]"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F0F0F5]/80 border border-[#E3E3EA] flex items-start gap-3 text-xs text-[#36364A]">
            <Info className="h-4 w-4 text-[#403F5E] mt-0.5 flex-shrink-0" />
            <p className="leading-relaxed">
              Per-document collaboration permissions (Owner, Editor, Approver, Viewer) are configured individually on each document and cannot be bypassed by global roles. Profile editing and password change endpoints are not currently exposed by the backend API.
            </p>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
