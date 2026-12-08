import { createContext, useContext, useState, useCallback } from 'react';
import api from '../services/api';

const DocumentContext = createContext(null);

export function DocumentProvider({ children }) {
  const [myDocuments, setMyDocuments] = useState([]);
  const [publicDocuments, setPublicDocuments] = useState([]);
  const [currentDocument, setCurrentDocument] = useState(null);
  const [currentVersion, setCurrentVersion] = useState(null);
  const [versions, setVersions] = useState([]);
  const [branches, setBranches] = useState([]);
  const [currentBranch, setCurrentBranch] = useState('main');
  const [loading, setLoading] = useState(false);

  const fetchMyDocuments = useCallback(async (filters = {}) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.search) params.set('search', filters.search);
      if (filters.status && filters.status !== 'all') params.set('status', filters.status);
      if (filters.tag && filters.tag !== 'all') params.set('tag', filters.tag);
      if (filters.role && filters.role !== 'all') params.set('role', filters.role);
      const qs = params.toString();
      const res = await api.get(`/documents/my${qs ? `?${qs}` : ''}`);
      setMyDocuments(res.data);
    } catch (err) {
      console.error('Failed to fetch my documents:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPublicDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/documents/public');
      setPublicDocuments(res.data);
    } catch (err) {
      console.error('Failed to fetch public documents:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchDocument = useCallback(async (id) => {
    setLoading(true);
    try {
      const res = await api.get(`/documents/${id}`);
      setCurrentDocument(res.data.document);
      setCurrentVersion(res.data.currentVersion);
      if (res.data.branches) {
        setBranches(res.data.branches);
      }
      const initialBranch = res.data.document?.defaultBranch || 'main';
      setCurrentBranch(initialBranch);
      return res.data;
    } catch (err) {
      console.error('Failed to fetch document:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchBranches = useCallback(async (docId) => {
    try {
      const res = await api.get(`/documents/${docId}/branches`);
      setBranches(res.data);
      return res.data;
    } catch (err) {
      console.error('Failed to fetch branches:', err);
    }
  }, []);

  const createBranch = useCallback(async (docId, name, fromVersionId) => {
    const res = await api.post(`/documents/${docId}/branches`, {
      name,
      fromVersionId,
    });
    setBranches((prev) => {
      const exists = prev.some((b) => b.name === res.data.branch.name);
      return exists ? prev : [...prev, res.data.branch];
    });
    return res.data.branch;
  }, []);

  const fetchVersions = useCallback(async (docId, page = 1, branch = null) => {
    try {
      const branchParam = branch ? `&branch=${encodeURIComponent(branch)}` : '';
      const res = await api.get(`/documents/${docId}/versions?page=${page}&limit=50${branchParam}`);
      setVersions(res.data.versions);
      return res.data;
    } catch (err) {
      console.error('Failed to fetch versions:', err);
    }
  }, []);

  const selectVersion = useCallback(async (versionId) => {
    try {
      const res = await api.get(`/versions/${versionId}`);
      setCurrentVersion(res.data.version);
      return res.data.version;
    } catch (err) {
      console.error('Failed to fetch version:', err);
    }
  }, []);

  return (
    <DocumentContext.Provider
      value={{
        myDocuments, publicDocuments, currentDocument, currentVersion, versions, branches, currentBranch, loading,
        fetchMyDocuments, fetchPublicDocuments, fetchDocument, fetchVersions, fetchBranches, createBranch, selectVersion,
        setCurrentDocument, setCurrentVersion, setVersions, setBranches, setCurrentBranch,
      }}
    >
      {children}
    </DocumentContext.Provider>
  );
}

export function useDocuments() {
  const ctx = useContext(DocumentContext);
  if (!ctx) throw new Error('useDocuments must be used within DocumentProvider');
  return ctx;
}
