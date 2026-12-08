import { createContext, useContext, useState, useCallback } from 'react';
import { documentService, branchService, versionService } from '../services';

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
      const data = await documentService.listMy(filters);
      setMyDocuments(data);
      return data;
    } catch (err) {
      console.error('Failed to fetch my documents:', err);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPublicDocuments = useCallback(async (filters = {}) => {
    setLoading(true);
    try {
      const data = await documentService.listPublic(filters);
      setPublicDocuments(data);
      return data;
    } catch (err) {
      console.error('Failed to fetch public documents:', err);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchDocument = useCallback(async (id) => {
    setLoading(true);
    try {
      const data = await documentService.getById(id);
      setCurrentDocument(data.document);
      setCurrentVersion(data.currentVersion);
      if (data.branches) {
        setBranches(data.branches);
      }
      const initialBranch = data.document?.defaultBranch || 'main';
      setCurrentBranch(initialBranch);
      return data;
    } catch (err) {
      console.error('Failed to fetch document:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchBranches = useCallback(async (docId) => {
    try {
      const data = await branchService.list(docId);
      setBranches(data);
      return data;
    } catch (err) {
      console.error('Failed to fetch branches:', err);
      return [];
    }
  }, []);

  const createBranch = useCallback(async (docId, name, fromVersionId) => {
    const data = await branchService.create(docId, { name, fromVersionId });
    setBranches((prev) => {
      const exists = prev.some((b) => b.name === data.branch.name);
      return exists ? prev : [...prev, data.branch];
    });
    return data.branch;
  }, []);

  const fetchVersions = useCallback(async (docId, page = 1, branch = null) => {
    try {
      const data = await versionService.listVersions(docId, page, branch);
      setVersions(data.versions || []);
      return data;
    } catch (err) {
      console.error('Failed to fetch versions:', err);
      return { versions: [] };
    }
  }, []);

  const selectVersion = useCallback(async (versionId) => {
    try {
      const data = await versionService.getVersion(versionId);
      setCurrentVersion(data.version);
      return data.version;
    } catch (err) {
      console.error('Failed to fetch version:', err);
      return null;
    }
  }, []);

  return (
    <DocumentContext.Provider
      value={{
        myDocuments,
        publicDocuments,
        currentDocument,
        currentVersion,
        versions,
        branches,
        currentBranch,
        loading,
        fetchMyDocuments,
        fetchPublicDocuments,
        fetchDocument,
        fetchVersions,
        fetchBranches,
        createBranch,
        selectVersion,
        setCurrentDocument,
        setCurrentVersion,
        setVersions,
        setBranches,
        setCurrentBranch,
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
