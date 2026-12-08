import { useState, useEffect } from 'react';
import { X, Users, Search, Tag, Shield, Plus, Trash2 } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';

export default function AccessControlModal({ document, onClose, onUpdated }) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [editors, setEditors] = useState(document?.accessControl?.editors || []);
  const [approvers, setApprovers] = useState(document?.accessControl?.approvers || []);
  const [viewers, setViewers] = useState(document?.accessControl?.viewers || []);
  const [tagsText, setTagsText] = useState((document?.tags || []).join(', '));
  const [description, setDescription] = useState(document?.description || '');
  const [visibility, setVisibility] = useState(document?.visibility || 'private');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/auth/users?q=${encodeURIComponent(query)}`);
        const ownerId = document?.accessControl?.owner?._id || document?.accessControl?.owner;
        setUsers((res.data || []).filter((u) => u._id !== ownerId));
      } catch (err) {
        console.error('Failed to search users:', err);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query, document]);

  const addUserToRole = (userObj, role) => {
    const id = userObj._id;
    const setterMap = { editor: setEditors, approver: setApprovers, viewer: setViewers };
    const listMap = { editor: editors, approver: approvers, viewer: viewers };
    if (listMap[role].some((u) => (u._id || u) === id)) return;
    setterMap[role]([...listMap[role], userObj]);
  };

  const removeUserFromRole = (id, role) => {
    const setterMap = { editor: setEditors, approver: setApprovers, viewer: setViewers };
    const listMap = { editor: editors, approver: approvers, viewer: viewers };
    setterMap[role](listMap[role].filter((u) => (u._id || u) !== id));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await Promise.all([
        api.post(`/documents/${document._id}/access`, {
          editors: editors.map((u) => u._id || u),
          approvers: approvers.map((u) => u._id || u),
          viewers: viewers.map((u) => u._id || u),
        }),
        api.patch(`/documents/${document._id}`, {
          tags: tagsText,
          description,
          visibility,
        }),
      ]);
      toast.success('Access control & document settings saved');
      if (onUpdated) await onUpdated();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const renderRoleList = (title, roleKey, items, badgeClass) => (
    <div className="border border-gray-200 rounded-xl p-3 bg-gray-50/50">
      <p className="text-xs font-bold text-gray-800 mb-2">{title} ({items.length})</p>
      {items.length === 0 ? (
        <p className="text-[11px] text-gray-400">No users assigned</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.map((u) => (
            <span
              key={u._id || u}
              className={`inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded-lg border ${badgeClass}`}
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[2px] p-4">
      <div className="bg-white border border-gray-200 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-modal">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white z-10">
          <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Shield className="h-5 w-5 text-brand-600" />
            Manage Access Control & Document Settings
          </h3>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg">
            <X className="h-5 w-5 text-gray-400" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Metadata: Visibility, Tags, Description */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Visibility</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
              >
                <option value="private">Private (ACL members only)</option>
                <option value="public">Public (Visible in Explore)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1 flex items-center gap-1">
                <Tag className="h-3.5 w-3.5" />
                Tags (comma separated)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="e.g. policy, architecture, v2"
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary for search & collaborators..."
              className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm"
            />
          </div>

          {/* Collaborator Roles */}
          <div className="space-y-3 pt-2 border-t border-gray-100">
            <h4 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <Users className="h-4 w-4 text-brand-600" />
              Role-Based Access Control (RBAC)
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {renderRoleList('Editors', 'editor', editors, 'bg-blue-50 text-blue-700 border-blue-200')}
              {renderRoleList('Approvers', 'approver', approvers, 'bg-amber-50 text-amber-700 border-amber-200')}
              {renderRoleList('Viewers', 'viewer', viewers, 'bg-purple-50 text-purple-700 border-purple-200')}
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search users by username or email to assign role..."
                className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-xl text-sm"
              />
            </div>

            <div className="max-h-44 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-xl">
              {users.length === 0 ? (
                <div className="p-4 text-center text-xs text-gray-400">No matching users found.</div>
              ) : (
                users.map((u) => (
                  <div key={u._id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-gray-50">
                    <div>
                      <span className="font-semibold text-gray-900">{u.username}</span>
                      <span className="text-gray-400 ml-1.5">({u.email})</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => addUserToRole(u, 'editor')}
                        className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-md font-semibold flex items-center gap-0.5"
                      >
                        <Plus className="h-3 w-3" /> Editor
                      </button>
                      <button
                        type="button"
                        onClick={() => addUserToRole(u, 'approver')}
                        className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-md font-semibold flex items-center gap-0.5"
                      >
                        <Plus className="h-3 w-3" /> Approver
                      </button>
                      <button
                        type="button"
                        onClick={() => addUserToRole(u, 'viewer')}
                        className="px-2 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-md font-semibold flex items-center gap-0.5"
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

        <div className="p-4 border-t border-gray-100 bg-gray-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-200 rounded-xl"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
