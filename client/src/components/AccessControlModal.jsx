import { useState, useEffect } from 'react';
import { X, Users, Search, Tag, Shield, Plus, Trash2 } from 'lucide-react';
import { authService, accessControlService, documentService } from '../services';
import { useDebounce } from '../hooks/useDebounce';
import toast from 'react-hot-toast';

export default function AccessControlModal({ document, onClose, onUpdated }) {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 200);

  const [users, setUsers] = useState([]);
  const [editors, setEditors] = useState(document?.accessControl?.editors || []);
  const [approvers, setApprovers] = useState(document?.accessControl?.approvers || []);
  const [viewers, setViewers] = useState(document?.accessControl?.viewers || []);

  const [title, setTitle] = useState(document?.title || '');
  const [tagsText, setTagsText] = useState((document?.tags || []).join(', '));
  const [description, setDescription] = useState(document?.description || '');
  const [visibility, setVisibility] = useState(document?.visibility || 'private');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const list = await authService.searchUsers(debouncedQuery);
        const ownerId = String(
          document?.accessControl?.owner?._id || document?.accessControl?.owner || ''
        );
        setUsers((Array.isArray(list) ? list : []).filter((u) => u._id !== ownerId));
      } catch {
        // Ignore transient search errors
      }
    };
    fetchUsers();
  }, [debouncedQuery, document]);

  const addUserToRole = (userObj, role) => {
    const id = userObj._id;
    const setterMap = { editor: setEditors, approver: setApprovers, viewer: setViewers };
    const listMap = { editor: editors, approver: approvers, viewer: viewers };
    if (listMap[role].some((u) => String(u._id || u) === id)) return;
    setterMap[role]([...listMap[role], userObj]);
  };

  const removeUserFromRole = (id, role) => {
    const setterMap = { editor: setEditors, approver: setApprovers, viewer: setViewers };
    const listMap = { editor: editors, approver: approvers, viewer: viewers };
    setterMap[role](listMap[role].filter((u) => String(u._id || u) !== String(id)));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await Promise.all([
        accessControlService.updateAccess(document._id, {
          editors: editors.map((u) => u._id || u),
          approvers: approvers.map((u) => u._id || u),
          viewers: viewers.map((u) => u._id || u),
        }),
        documentService.updateMetadata(document._id, {
          title: title.trim() || document.title,
          tags: tagsText,
          description,
          visibility,
        }),
      ]);
      toast.success('Access permissions & document metadata saved');
      if (onUpdated) await onUpdated();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  const renderRoleList = (label, roleKey, items) => (
    <div className="border border-[#E3E3EA] rounded-xl p-3 bg-[#F0F0F5]/60">
      <p className="text-xs font-bold text-[#36364A] mb-2">
        {label} ({items.length})
      </p>
      {items.length === 0 ? (
        <p className="text-[11px] text-[#9292A5]">None assigned</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.map((u) => (
            <span
              key={u._id || u}
              className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded-lg border border-[#D6CEFF] bg-[#E9E5FF] text-[#36364A]"
            >
              {u.username || u}
              <button
                type="button"
                onClick={() => removeUserFromRole(u._id || u, roleKey)}
                className="hover:text-red-600"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#36354F]/40 backdrop-blur-[1px] p-4 animate-fade-in">
      <div className="bg-white border border-[#E3E3EA] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-modal">
        <div className="p-5 border-b border-[#E3E3EA] flex items-center justify-between sticky top-0 bg-white z-10">
          <h3 className="text-base font-bold text-[#36364A] flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#403F5E]" />
            Permissions &amp; Document Settings
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 hover:bg-[#F0F0F5] rounded-lg">
            <X className="h-4 w-4 text-[#9292A5]" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Metadata Controls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#36364A] mb-1">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-[#E3E3EA] rounded-xl text-sm text-[#36364A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#36364A] mb-1">Visibility</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
                className="w-full px-3 py-2 border border-[#E3E3EA] rounded-xl text-sm text-[#36364A]"
              >
                <option value="private">Private (ACL members only)</option>
                <option value="public">Public (Visible in Explore)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#36364A] mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary..."
                className="w-full px-3 py-2 border border-[#E3E3EA] rounded-xl text-sm text-[#36364A]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#36364A] mb-1 flex items-center gap-1">
                <Tag className="h-3.5 w-3.5" />
                Tags (comma separated)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="architecture, release, draft"
                className="w-full px-3 py-2 border border-[#E3E3EA] rounded-xl text-sm text-[#36364A]"
              />
            </div>
          </div>

          {/* Document-Level ACLs */}
          <div className="space-y-3 pt-3 border-t border-[#E3E3EA]">
            <div>
              <h4 className="text-sm font-bold text-[#36364A] flex items-center gap-2">
                <Users className="h-4 w-4 text-[#403F5E]" />
                Document-Level Access Control
              </h4>
              <p className="text-[11px] text-[#9292A5] mt-0.5">
                Permissions apply strictly to this document. Global user roles do not bypass document ACLs.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {renderRoleList('Editors', 'editor', editors)}
              {renderRoleList('Approvers', 'approver', approvers)}
              {renderRoleList('Viewers', 'viewer', viewers)}
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9292A5]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search users by username or email..."
                className="w-full pl-9 pr-3 py-2 border border-[#E3E3EA] rounded-xl text-sm text-[#36364A]"
              />
            </div>

            <div className="max-h-44 overflow-y-auto divide-y divide-[#E3E3EA] border border-[#E3E3EA] rounded-xl">
              {users.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#9292A5]">No matching users found.</div>
              ) : (
                users.map((u) => (
                  <div
                    key={u._id}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-[#F0F0F5]/60"
                  >
                    <div>
                      <span className="font-semibold text-[#36364A]">{u.username}</span>
                      <span className="text-[#9292A5] ml-1.5">({u.email})</span>
                    </div>
                    <div className="flex items-center gap-1 flex-wrap">
                      <button
                        type="button"
                        onClick={() => addUserToRole(u, 'editor')}
                        className="px-2 py-1 bg-[#E9E5FF] hover:bg-[#D6CEFF] text-[#36364A] rounded-md font-semibold flex items-center gap-0.5"
                      >
                        <Plus className="h-3 w-3" /> Editor
                      </button>
                      <button
                        type="button"
                        onClick={() => addUserToRole(u, 'approver')}
                        className="px-2 py-1 bg-[#F0F0F5] hover:bg-[#E9E5FF] text-[#36364A] rounded-md font-semibold flex items-center gap-0.5"
                      >
                        <Plus className="h-3 w-3" /> Approver
                      </button>
                      <button
                        type="button"
                        onClick={() => addUserToRole(u, 'viewer')}
                        className="px-2 py-1 bg-[#F0F0F5] hover:bg-[#E9E5FF] text-[#36364A] rounded-md font-semibold flex items-center gap-0.5"
                      >
                        <Plus className="h-3 w-3" /> Viewer
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-[#E3E3EA] bg-[#F0F0F5]/60 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-[#36364A] border border-[#E3E3EA] bg-white rounded-xl"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-5 py-2 bg-[#403F5E] hover:bg-[#36354F] disabled:opacity-50 text-white text-xs font-semibold rounded-xl"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
