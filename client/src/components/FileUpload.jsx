import { useState, useRef } from 'react';
import { Upload, FileText, X } from 'lucide-react';

export default function FileUpload({ onUpload, loading }) {
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [visibility, setVisibility] = useState('private');
  const [message, setMessage] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef(null);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped && /\.(txt|pdf|md|doc|docx)$/i.test(dropped.name)) {
      setFile(dropped);
      if (!title) setTitle(dropped.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      setFile(selected);
      if (!title) setTitle(selected.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title || file.name.replace(/\.[^/.]+$/, ''));
    if (description.trim()) formData.append('description', description.trim());
    if (tags.trim()) formData.append('tags', tags.trim());
    formData.append('visibility', visibility);
    formData.append('message', message || `Uploaded ${file.name}`);
    onUpload(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div
        onDrop={handleDrop}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-7 text-center cursor-pointer transition-colors ${
          dragOver
            ? 'border-[#A69AEF] bg-[#E9E5FF]/50'
            : file
            ? 'border-emerald-400 bg-emerald-50/50'
            : 'border-[#E3E3EA] hover:border-[#A69AEF] bg-[#F0F0F5]/60'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".txt,.pdf,.md,.doc,.docx"
          onChange={handleFileChange}
          className="hidden"
        />
        {file ? (
          <div className="flex items-center justify-center gap-3">
            <FileText className="h-7 w-7 text-emerald-600" />
            <div className="text-left">
              <p className="text-sm font-semibold text-[#36364A]">{file.name}</p>
              <p className="text-xs text-[#9292A5]">{(file.size / 1024).toFixed(1)} KB</p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFile(null);
              }}
              className="p-1 hover:bg-[#E3E3EA] rounded-lg"
            >
              <X className="h-4 w-4 text-[#9292A5]" />
            </button>
          </div>
        ) : (
          <>
            <div className="w-11 h-11 mx-auto mb-3 bg-white border border-[#E3E3EA] rounded-xl flex items-center justify-center">
              <Upload className="h-5 w-5 text-[#403F5E]" />
            </div>
            <p className="text-sm text-[#36364A]">
              Drop a <strong>.pdf</strong>, <strong>.docx</strong>, <strong>.doc</strong>, <strong>.txt</strong>, or <strong>.md</strong> file
            </p>
            <p className="text-xs text-[#9292A5] mt-1">Server extracts text automatically (max 10 MB)</p>
          </>
        )}
      </div>

      <input
        type="text"
        placeholder="Document title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-[#36364A] text-sm placeholder-[#9292A5] focus:outline-none focus:border-[#A69AEF]"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="text"
          placeholder="Description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-[#36364A] text-sm placeholder-[#9292A5] focus:outline-none focus:border-[#A69AEF]"
        />
        <input
          type="text"
          placeholder="Tags (comma separated)"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-[#36364A] text-sm placeholder-[#9292A5] focus:outline-none focus:border-[#A69AEF]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="text"
          placeholder="Initial commit message (optional)"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-[#36364A] text-sm placeholder-[#9292A5] focus:outline-none focus:border-[#A69AEF]"
        />
        <select
          value={visibility}
          onChange={(e) => setVisibility(e.target.value)}
          className="w-full px-3.5 py-2.5 bg-white border border-[#E3E3EA] rounded-xl text-[#36364A] text-sm focus:outline-none focus:border-[#A69AEF]"
        >
          <option value="private">Private (ACL members)</option>
          <option value="public">Public (Visible in Explore)</option>
        </select>
      </div>

      <button
        type="submit"
        disabled={!file || loading}
        className="w-full py-2.5 bg-[#403F5E] hover:bg-[#36354F] disabled:opacity-50 text-white font-semibold rounded-xl text-sm transition-colors"
      >
        {loading ? 'Extracting & Uploading...' : 'Upload & Extract Text'}
      </button>
    </form>
  );
}
