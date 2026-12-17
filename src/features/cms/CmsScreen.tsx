import { Button, ConfirmDialog, ErrorNotice, Loading, Notice } from "@cadence/screen-ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onWrite, type Section } from "../../bridge/services";
import { scopeError, useCanvasReadOnly, useScope } from "../../bridge/scope";
import { clientFor } from "../../bridge/services";
import {
  createFavcrmMcpAdapter,
  hasBlogReadScope,
  hasBlogWriteScope,
  isModuleDisabledError,
  type ConnectionTarget,
} from "../../domain/favcrm-mcp-adapter";
import type {
  CmsCategory,
  CmsPostDetail,
  CmsPostSummary,
  CmsPostType,
  ConnectionResolution,
  WriteOutcome,
} from "../../domain/types";
import {
  CategoryFormDrawer,
  PostDetailDrawer,
  PostFormDrawer,
  PostTypeDetailDrawer,
  PostTypeFormDrawer,
} from "./CmsDrawers";
import { CmsLocaleProvider, useLocale } from "./locale";
import { ConnectionBanner, ModuleDisabledCard, StatusPill, WriteScopeBanner } from "./uiParts";
import { CategoriesView, PostTypesView, PostsView } from "./Views";
import "./cms.css";

const HOST_PUSH_TIMEOUT_MS = 15000;

function initialLocale(): "en" | "zh-TW" {
  return typeof navigator !== "undefined" && /^zh\b/i.test(navigator.language ?? "")
    ? "zh-TW"
    : "en";
}

export default function CmsScreen() {
  const snapshot = useScope();
  const locale = useRef<"en" | "zh-TW">(initialLocale());
  if (snapshot) locale.current = snapshot.presentationLocale;
  return (
    <CmsLocaleProvider locale={locale.current}>
      <Mounted />
    </CmsLocaleProvider>
  );
}

function Mounted() {
  const { t } = useLocale();
  const snapshot = useScope();
  const canvas = useCanvasReadOnly();
  const [unreachable, setUnreachable] = useState(false);

  useEffect(() => {
    if (snapshot) return;
    const timer = setTimeout(() => setUnreachable(true), HOST_PUSH_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [snapshot]);

  const adapter = useMemo(
    () => (snapshot ? createFavcrmMcpAdapter(clientFor(snapshot.scope)) : null),
    [snapshot?.scope.installId, snapshot?.scope.digest],
  );

  const [connState, setConnState] = useState<ConnectionResolution | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [moduleDisabled, setModuleDisabled] = useState(false);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [connectBusy, setConnectBusy] = useState(false);

  const [posts, setPosts] = useState<CmsPostSummary[]>([]);
  const [categories, setCategories] = useState<CmsCategory[]>([]);
  const [postTypes, setPostTypes] = useState<CmsPostType[]>([]);

  const [detailPost, setDetailPost] = useState<CmsPostSummary | null>(null);
  const [postFormOpen, setPostFormOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<CmsPostDetail | null>(null);
  const [deletedPostId, setDeletedPostId] = useState<string | null>(null);

  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CmsCategory | null>(null);
  const [confirmDeleteCategory, setConfirmDeleteCategory] = useState<CmsCategory | null>(null);
  const [catDeleteBusy, setCatDeleteBusy] = useState(false);
  const [catDeleteErr, setCatDeleteErr] = useState<string | null>(null);
  const [deletedCategoryId, setDeletedCategoryId] = useState<string | null>(null);

  const [detailType, setDetailType] = useState<CmsPostType | null>(null);
  const [typeFormOpen, setTypeFormOpen] = useState(false);
  const [editingType, setEditingType] = useState<CmsPostType | null>(null);
  const [deletedTypeId, setDeletedTypeId] = useState<string | null>(null);

  const activeSection: Section = snapshot?.route.section ?? "posts";
  const routeTargetId = snapshot?.route.params?.id ?? snapshot?.route.record_id ?? null;

  const postsRef = useRef(posts);
  postsRef.current = posts;
  const typesRef = useRef(postTypes);
  typesRef.current = postTypes;
  const sectionRef = useRef(activeSection);
  sectionRef.current = activeSection;
  const routeTargetIdRef = useRef<string | null>(routeTargetId);
  routeTargetIdRef.current = routeTargetId;
  const requestSeqRef = useRef(0);
  const lastSectionKeyRef = useRef("");

  useEffect(() => {
    setDetailPost(null);
    setDetailType(null);
  }, [activeSection]);

  const applyDeepLink = useCallback(
    (section: Section, loadedPosts: CmsPostSummary[], loadedTypes: CmsPostType[]) => {
      const targetId = routeTargetIdRef.current;
      if (!targetId) return;
      if (section === "posts") {
        const hit = loadedPosts.find((p) => p.id === targetId || p.slug === targetId);
        if (hit) setDetailPost(hit);
      } else if (section === "types") {
        const hit = loadedTypes.find((pt) => pt.id === targetId || pt.slug === targetId);
        if (hit) setDetailType(hit);
      }
    },
    [],
  );

  const loadAll = useCallback(async () => {
    if (!adapter) return;
    const seq = ++requestSeqRef.current;
    setBusy(true);
    setLoadErr(null);
    setModuleDisabled(false);

    try {
      const res = await adapter.listConnections();
      if (seq !== requestSeqRef.current) return;
      setConnState(res);

      if (res.state !== "connected" || !res.connection) {
        setBusy(false);
        return;
      }

      const target: ConnectionTarget = {
        id: res.connection.id,
        revision: res.connection.revision,
      };
      if (!hasBlogReadScope(res.connection)) {
        setBusy(false);
        return;
      }

      const [postResult, catResult, typeResult] = await Promise.all([
        adapter.listPosts(target, { limit: 50 }),
        adapter.listCategories(target),
        adapter.listPostTypes(target),
      ]);
      if (seq !== requestSeqRef.current) return;
      setPosts(postResult.items);
      setCategories(catResult);
      setPostTypes(typeResult);
      applyDeepLink(sectionRef.current, postResult.items, typeResult);
    } catch (e) {
      if (seq !== requestSeqRef.current) return;
      if (isModuleDisabledError(e)) {
        setModuleDisabled(true);
      } else {
        setLoadErr(e instanceof Error ? e.message : "Failed to load CMS data.");
      }
    } finally {
      if (seq === requestSeqRef.current) setBusy(false);
    }
  }, [adapter, applyDeepLink]);

  useEffect(() => {
    if (!adapter) return;
    void loadAll();
    return onWrite(() => {
      void loadAll();
    });
  }, [adapter, loadAll]);

  useEffect(() => {
    const key = `${activeSection}:${routeTargetId ?? ""}`;
    if (key === lastSectionKeyRef.current) return;
    lastSectionKeyRef.current = key;
    if (connState?.state === "connected") {
      applyDeepLink(activeSection, postsRef.current, typesRef.current);
    }
  }, [activeSection, routeTargetId, connState?.state, applyDeepLink]);

  if (!snapshot) {
    const err = scopeError();
    if (err || unreachable) {
      return (
        <div className="app-outlet cms-root">
          <ErrorNotice>{err ?? "Workspace bridge timed out."}</ErrorNotice>
        </div>
      );
    }
    return (
      <div className="app-outlet cms-root">
        <Loading>{t.loadingApp}</Loading>
      </div>
    );
  }

  const canConnect = snapshot.actions.includes("mcp.connect");
  const canCallWrite = !canvas && snapshot.actions.includes("mcp.write");
  const activeConn = connState?.connection ?? null;
  const target: ConnectionTarget | null = activeConn
    ? { id: activeConn.id, revision: activeConn.revision }
    : null;
  const hasBlogWrite = canCallWrite && hasBlogWriteScope(activeConn);

  const handleConnect = async (writeScopes: boolean, existingId?: string | null) => {
    if (!adapter || !canConnect || connectBusy) return;
    setConnectBusy(true);
    setLoadErr(null);
    try {
      await adapter.startConnect(activeSection, writeScopes, existingId);
      await loadAll();
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Authorization could not start.");
    } finally {
      setConnectBusy(false);
    }
  };

  const handleOutcomeNotice = (outcome: WriteOutcome<unknown>, fallback: string) => {
    if (outcome.pendingApproval) {
      const ref = outcome.approvalId ? ` (#${outcome.approvalId})` : "";
      setNoticeBanner(`${outcome.message ?? t.approvalQueuedNotice}${ref}`);
    } else {
      setNoticeBanner(fallback);
    }
  };

  const handleDeleteCategoryConfirmed = async () => {
    if (!adapter || !target || !confirmDeleteCategory || catDeleteBusy) return;
    setCatDeleteBusy(true);
    setCatDeleteErr(null);
    try {
      const outcome = await adapter.deleteCategory(target, confirmDeleteCategory.id);
      if (!outcome.pendingApproval) setDeletedCategoryId(confirmDeleteCategory.id);
      handleOutcomeNotice(outcome, t.deletedCategoryBanner);
      setConfirmDeleteCategory(null);
      await loadAll();
    } catch (e) {
      setCatDeleteErr(e instanceof Error ? e.message : "Failed to delete category.");
    } finally {
      setCatDeleteBusy(false);
    }
  };

  const headerTitle =
    activeSection === "posts"
      ? t.postsHeadline
      : activeSection === "categories"
        ? t.categoriesHeadline
        : t.typesHeadline;
  const headerSubhead =
    activeSection === "posts"
      ? t.postsSubhead
      : activeSection === "categories"
        ? t.categoriesSubhead
        : t.typesSubhead;

  return (
    <div className="app-outlet cms-root">
      <div className="cms-row-between">
        <div>
          <div className="cms-header-meta">
            <h2 className="cms-title">{headerTitle}</h2>
            <StatusPill tone="info" label={t.workspaceLabel} />
          </div>
          <p className="cms-subtitle">{headerSubhead}</p>
        </div>

        <div className="cms-actions">
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => void loadAll()}>
            {t.refreshBtn}
          </Button>
          {activeSection === "posts" && hasBlogWrite && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setEditingPost(null);
                setPostFormOpen(true);
              }}
            >
              {t.newPostBtn}
            </Button>
          )}
          {activeSection === "categories" && hasBlogWrite && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setEditingCategory(null);
                setCategoryFormOpen(true);
              }}
            >
              {t.newCategoryBtn}
            </Button>
          )}
          {activeSection === "types" && hasBlogWrite && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setEditingType(null);
                setTypeFormOpen(true);
              }}
            >
              {t.newTypeBtn}
            </Button>
          )}
        </div>
      </div>

      {canvas && <Notice>{t.readOnlyCanvasNotice}</Notice>}

      {noticeBanner && (
        <Notice>
          <div className="cms-row-between">
            <span>{noticeBanner}</span>
            <Button variant="ghost" size="sm" onClick={() => setNoticeBanner(null)}>
              {t.closeBtn}
            </Button>
          </div>
        </Notice>
      )}

      {deletedPostId && adapter && target && hasBlogWrite && (
        <Notice>
          <div className="cms-row-between">
            <span>{t.deletedPostBanner}</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                const outcome = await adapter.restorePost(target, deletedPostId);
                setDeletedPostId(null);
                handleOutcomeNotice(outcome, t.postRestoredMsg);
                await loadAll();
              }}
            >
              {t.restoreBtn}
            </Button>
          </div>
        </Notice>
      )}

      {deletedCategoryId && adapter && target && hasBlogWrite && (
        <Notice>
          <div className="cms-row-between">
            <span>{t.deletedCategoryBanner}</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                const outcome = await adapter.restoreCategory(target, deletedCategoryId);
                setDeletedCategoryId(null);
                handleOutcomeNotice(outcome, t.categoryRestoredMsg);
                await loadAll();
              }}
            >
              {t.restoreBtn}
            </Button>
          </div>
        </Notice>
      )}

      {deletedTypeId && adapter && target && hasBlogWrite && (
        <Notice>
          <div className="cms-row-between">
            <span>{t.deletedTypeBanner}</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                const outcome = await adapter.restorePostType(target, deletedTypeId);
                setDeletedTypeId(null);
                handleOutcomeNotice(outcome, t.typeRestoredMsg);
                await loadAll();
              }}
            >
              {t.restoreBtn}
            </Button>
          </div>
        </Notice>
      )}

      {loadErr && <ErrorNotice>{loadErr}</ErrorNotice>}

      {connState === null ? (
        <Loading>{t.loadingApp}</Loading>
      ) : connState.state !== "connected" ? (
        <ConnectionBanner
          resolution={connState}
          canConnect={canConnect && !canvas}
          busy={connectBusy}
          error={loadErr}
          onConnect={(id) => void handleConnect(false, id)}
          onRetry={() => void loadAll()}
        />
      ) : moduleDisabled ? (
        <ModuleDisabledCard />
      ) : (
        <>
          {canCallWrite && canConnect && !hasBlogWriteScope(activeConn) && (
            <WriteScopeBanner
              busy={connectBusy}
              onAuthorizeWrite={() => void handleConnect(true, activeConn?.id)}
            />
          )}

          {activeSection === "posts" && (
            <PostsView
              posts={posts}
              postTypes={postTypes}
              onSelectPost={(p) => setDetailPost(p)}
            />
          )}

          {activeSection === "categories" && (
            <CategoriesView
              categories={categories}
              canEdit={hasBlogWrite}
              onEditCategory={(cat) => {
                setEditingCategory(cat);
                setCategoryFormOpen(true);
              }}
              onDeleteCategory={(cat) => setConfirmDeleteCategory(cat)}
            />
          )}

          {activeSection === "types" && (
            <PostTypesView
              postTypes={postTypes}
              onSelectType={(pt) => setDetailType(pt)}
            />
          )}
        </>
      )}

      {detailPost && adapter && target && (
        <PostDetailDrawer
          adapter={adapter}
          connection={target}
          post={detailPost}
          canEdit={hasBlogWrite}
          onClose={() => setDetailPost(null)}
          onEditPost={(d) => {
            setDetailPost(null);
            setEditingPost(d);
            setPostFormOpen(true);
          }}
          onDeleted={async (postId, outcome) => {
            if (!outcome.pendingApproval) setDeletedPostId(postId);
            handleOutcomeNotice(outcome, t.postDeletedMsg);
            await loadAll();
          }}
          onOutcomeNotice={handleOutcomeNotice}
        />
      )}

      {postFormOpen && adapter && target && (
        <PostFormDrawer
          adapter={adapter}
          connection={target}
          editing={editingPost}
          postTypes={postTypes}
          categories={categories}
          onClose={() => {
            setPostFormOpen(false);
            setEditingPost(null);
          }}
          onSaved={async (outcome) => {
            handleOutcomeNotice(outcome, t.postSavedMsg);
            await loadAll();
          }}
        />
      )}

      {categoryFormOpen && adapter && target && (
        <CategoryFormDrawer
          adapter={adapter}
          connection={target}
          editing={editingCategory}
          onClose={() => {
            setCategoryFormOpen(false);
            setEditingCategory(null);
          }}
          onSaved={async (outcome) => {
            handleOutcomeNotice(outcome, t.categorySavedMsg);
            await loadAll();
          }}
        />
      )}

      {confirmDeleteCategory && (
        <ConfirmDialog
          title={t.categoryDeleteConfirmTitle}
          body={t.categoryDeleteConfirmBody}
          confirmLabel={t.categoryDeleteConfirmAction}
          pending={catDeleteBusy}
          error={catDeleteErr}
          onConfirm={handleDeleteCategoryConfirmed}
          onCancel={() => {
            setConfirmDeleteCategory(null);
            setCatDeleteErr(null);
          }}
        />
      )}

      {detailType && adapter && target && (
        <PostTypeDetailDrawer
          adapter={adapter}
          connection={target}
          postType={detailType}
          canEdit={hasBlogWrite}
          onClose={() => setDetailType(null)}
          onEditType={(pt) => {
            setDetailType(null);
            setEditingType(pt);
            setTypeFormOpen(true);
          }}
          onDeletedType={async (postTypeId, outcome) => {
            if (!outcome.pendingApproval) setDeletedTypeId(postTypeId);
            handleOutcomeNotice(outcome, t.deletedTypeBanner);
            await loadAll();
          }}
          onOutcomeNotice={handleOutcomeNotice}
        />
      )}

      {typeFormOpen && adapter && target && (
        <PostTypeFormDrawer
          adapter={adapter}
          connection={target}
          editing={editingType}
          onClose={() => {
            setTypeFormOpen(false);
            setEditingType(null);
          }}
          onSaved={async (outcome) => {
            handleOutcomeNotice(outcome, t.typeSavedMsg);
            await loadAll();
          }}
        />
      )}
    </div>
  );
}
