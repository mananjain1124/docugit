/**
 * Mirrors server/middlewares/auth.js `hasUserAccess` exactly so frontend controls
 * never grant unwarranted privileges from global user roles alone.
 */
export function getDocumentPermissions(doc, user) {
  if (!doc || !user) {
    return {
      isOwner: false,
      isEditor: false,
      isApprover: false,
      isViewer: false,
      isAdmin: false,
      isPublicViewer: false,
      hasExplicitRole: false,
    };
  }

  const userId = String(user.id || user._id || '');
  const ownerId = String(doc.accessControl?.owner?._id || doc.accessControl?.owner || '');
  const createdById = String(doc.createdBy?._id || doc.createdBy || '');

  const inList = (list = []) => list.some((entry) => String(entry?._id || entry) === userId);

  const isAdmin = user.role === 'admin';
  const isOwner = ownerId === userId || (!ownerId && createdById === userId);
  const listedEditor = inList(doc.accessControl?.editors);
  const listedApprover = inList(doc.accessControl?.approvers);
  const listedViewer = inList(doc.accessControl?.viewers);

  const hasExplicitRole = isOwner || listedEditor || listedApprover || listedViewer || isAdmin;
  const isPublicViewer = doc.visibility === 'public' && !hasExplicitRole;

  return {
    isAdmin,
    isOwner: isOwner || isAdmin,
    isEditor: isOwner || listedEditor || isAdmin,
    isApprover: isOwner || listedApprover || isAdmin,
    isViewer: doc.visibility === 'public' || hasExplicitRole,
    isPublicViewer,
    hasExplicitRole,
  };
}
