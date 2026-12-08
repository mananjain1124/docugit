import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileText, Upload, ArrowLeft } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { documentService } from '../services';
import FileUpload from '../components/FileUpload';
import toast from 'react-hot-toast';

export default function CreateDocumentPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState(searchParams.get('mode') === 'upload' ? 'upload' : 'text');
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    tags: '',
    content: '',
    message: '',
    visibility: 'private',
  });

  useEffect(() => {
    setMode(searchParams.get('mode') === 'upload' ? 'upload' : 'text');
  }, [searchParams]);

  const handleCreateText = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      toast.error('Title and content are required');
      return;
    }
    setSubmitting(true);
    try {
      const res = await documentService.create({
        title: form.title.trim(),
        description: form.description.trim(),
        tags: form.tags,
        content: form.content,
        message: form.message.trim() || 'Initial version',
        visibility: form.visibility,
      });
      toast.success('Document created with v1 on main branch');
      navigate(`/document/${res.document._id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create document');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpload = async (formData) => {
    setSubmitting(true);
    try {
      const res = await documentService.upload(formData);
      toast.success('File uploaded and text extracted!');
      navigate(`/document/${res.document._id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Upload failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/documents')}
            className="p-2 bg-white border border-[#E3E3EA] rounded-xl hover:bg-[#F0F0F5] text-[#36364A]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-[#36364A]">Create or Upload Document</h1>
            <p className="text-xs text-[#9292A5]">
              Starts automatically with Version 1 on the default <span className="font-mono">main</span> branch.
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E3E3EA] rounded-2xl p-6 shadow-card space-y-5">
          <div className="inline-flex bg-[#F0F0F5] border border-[#E3E3EA] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'text' ? 'bg-[#E9E5FF] text-[#36364A]' : 'text-[#9292A5] hover:text-[#36364A]'
              }`}
            >
              <FileText className="h-4 w-4" />
              Write Text / Markdown
            </button>
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'upload' ? 'bg-[#E9E5FF] text-[#36364A]' : 'text-[#9292A5] hover:text-[#36364A]'
              }`}
            >
              <Upload className="h-4 w-4" />
              Upload PDF / DOCX / DOC / TXT / MD
            </button>
          </div>

          {mode === 'text' ? (
            <form onSubmit={handleCreateText} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#36364A] mb-1.5">
                  Document Title
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. System Architecture Specification"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] focus:outline-none focus:border-[#A69AEF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#36364A] mb-1.5">
                    Description
                  </label>
                  <input
                    type="text"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Brief summary..."
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] focus:outline-none focus:border-[#A69AEF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#36364A] mb-1.5">
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.tags}
                    onChange={(e) => setForm({ ...form, tags: e.target.value })}
                    placeholder="spec, policy, release"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] focus:outline-none focus:border-[#A69AEF]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#36364A] mb-1.5">
                  Document Content
                </label>
                <textarea
                  required
                  rows={12}
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  placeholder="Write or paste initial document content..."
                  className="w-full p-4 bg-white border border-[#E3E3EA] rounded-xl text-sm font-mono text-[#36364A] focus:outline-none focus:border-[#A69AEF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#36364A] mb-1.5">
                    Initial Commit Message
                  </label>
                  <input
                    type="text"
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Initial version"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] focus:outline-none focus:border-[#A69AEF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#36364A] mb-1.5">
                    Visibility
                  </label>
                  <select
                    value={form.visibility}
                    onChange={(e) => setForm({ ...form, visibility: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-sm text-[#36364A] focus:outline-none focus:border-[#A69AEF]"
                  >
                    <option value="private">Private (ACL members only)</option>
                    <option value="public">Public (Visible in Explore)</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-[#403F5E] hover:bg-[#36354F] disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors"
              >
                {submitting ? 'Creating Document...' : 'Create Document'}
              </button>
            </form>
          ) : (
            <FileUpload onUpload={handleUpload} loading={submitting} />
          )}
        </div>
      </div>
    </AppLayout>
  );
}
