import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { DocumentProvider } from './context/DocumentContext';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import DocumentsPage from './pages/DocumentsPage';
import ExplorePage from './pages/ExplorePage';
import CreateDocumentPage from './pages/CreateDocumentPage';
import DocumentPage from './pages/DocumentPage';
import DiffPage from './pages/DiffPage';
import AnalyticsPage from './pages/AnalyticsPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import {
  BranchesWorkspacePage,
  VersionsWorkspacePage,
  MergeRequestsWorkspacePage,
  ApprovalsWorkspacePage,
  CommentsWorkspacePage,
  AccessRequestsPage,
  ActivityHistoryPage,
  UsersDirectoryPage,
} from './pages/CollaborationPages';

function AdminRoute({ children }) {
  const { user } = useAuth();
  if (user?.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <DocumentProvider>
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 3000,
                style: {
                  background: '#FFFFFF',
                  color: '#36364A',
                  border: '1px solid #E3E3EA',
                  fontSize: '13px',
                  fontWeight: '500',
                  boxShadow: '0 4px 12px rgba(54, 54, 74, 0.08)',
                  borderRadius: '12px',
                  padding: '10px 14px',
                },
              }}
            />
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
              <Route path="/documents" element={<ProtectedRoute><DocumentsPage /></ProtectedRoute>} />
              <Route path="/shared" element={<ProtectedRoute><DocumentsPage sharedOnly /></ProtectedRoute>} />
              <Route path="/explore" element={<ProtectedRoute><ExplorePage /></ProtectedRoute>} />
              <Route path="/documents/new" element={<ProtectedRoute><CreateDocumentPage /></ProtectedRoute>} />
              <Route path="/document/:id" element={<ProtectedRoute><DocumentPage /></ProtectedRoute>} />
              <Route path="/diff" element={<ProtectedRoute><DiffPage /></ProtectedRoute>} />

              <Route path="/branches" element={<ProtectedRoute><BranchesWorkspacePage /></ProtectedRoute>} />
              <Route path="/versions" element={<ProtectedRoute><VersionsWorkspacePage /></ProtectedRoute>} />
              <Route path="/merge-requests" element={<ProtectedRoute><MergeRequestsWorkspacePage /></ProtectedRoute>} />
              <Route path="/approvals" element={<ProtectedRoute><ApprovalsWorkspacePage /></ProtectedRoute>} />
              <Route path="/comments" element={<ProtectedRoute><CommentsWorkspacePage /></ProtectedRoute>} />
              <Route path="/access-requests" element={<ProtectedRoute><AccessRequestsPage /></ProtectedRoute>} />
              <Route path="/activity" element={<ProtectedRoute><ActivityHistoryPage /></ProtectedRoute>} />

              <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
              <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
              <Route
                path="/users"
                element={
                  <ProtectedRoute>
                    <AdminRoute>
                      <UsersDirectoryPage />
                    </AdminRoute>
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </DocumentProvider>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
