import {
  Button,
  ConfirmDialog,
  Detail,
  DrawerShell,
  ErrorNotice,
  Field,
  Notice,
  Select,
} from "@cadence/screen-ui";
import { useEffect, useState, type FormEvent } from "react";
import { useUnsavedEdits } from "../../bridge/leave";
import {
  createFavcrmMcpAdapter,
  extractBlockSummary,
  type ConnectionTarget,
} from "../../domain/favcrm-mcp-adapter";
import type {
  CmsCategory,
  CmsPostDetail,
  CmsPostSummary,
  CmsPostType,
  CmsPostTypeField,
  ContentBlock,
  PostFieldType,
  PostStatus,
  VisibilityMode,
  WriteOutcome,
} from "../../domain/types";
import { useLocale } from "./locale";
import { formatShortDate, PostStatusPill, StatusPill, VisibilityPill } from "./uiParts";

type Adapter = ReturnType<typeof createFavcrmMcpAdapter>;

const FIELD_TYPES: readonly PostFieldType[] = [
  "text",
  "textarea",
  "richtext",
  "number",
  "boolean",
  "date",
  "datetime",
  "select",
  "multiselect",
  "url",
  "email",
  "image",
  "file",
  "gallery",
  "attachments",
  "repeater",
];

function blockLabelText(block: ContentBlock): string {
  const d = block.data;
  if (typeof d.question === "string") return d.question;
  if (typeof d.title === "string") return d.title;
  return "";
}

function blockBodyText(block: ContentBlock): string {
  const d = block.data;
  if (typeof d.text === "string") return d.text;
  if (typeof d.answer === "string") return d.answer;
  if (typeof d.url === "string") return d.url;
  return "";
}

export function PostDetailDrawer({
  adapter,
  connection,
  post,
  canEdit,
  onClose,
  onEditPost,
  onDeleted,
  onOutcomeNotice,
}: {
  adapter: Adapter;
  connection: ConnectionTarget;
  post: CmsPostSummary;
  canEdit: boolean;
  onClose: () => void;
  onEditPost: (detail: CmsPostDetail) => void;
  onDeleted: (postId: string, outcome: WriteOutcome<unknown>) => Promise<void>;
  onOutcomeNotice: (outcome: WriteOutcome<unknown>, fallback: string) => void;
}) {
  const { t } = useLocale();
  const [detail, setDetail] = useState<CmsPostDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  // Append block state
  const [newBlockType, setNewBlockType] = useState("paragraph");
  const [newBlockTitle, setNewBlockTitle] = useState("");
  const [newBlockBody, setNewBlockBody] = useState("");
  const [blockBusy, setBlockBusy] = useState(false);

  // Inline block edit state
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");

  const loadDetail = () => {
    setLoading(true);
    setErr(null);
    return adapter
      .getPost(connection, post.id)
      .then((d) => {
        setDetail(d);
      })
      .catch((e) => {
        setErr(e instanceof Error ? e.message : "Failed to load CMS post details.");
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErr(null);
    adapter
      .getPost(connection, post.id)
      .then((d) => {
        if (active) setDetail(d);
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : "Failed to load CMS post details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adapter, connection.id, post.id]);

  const shown: CmsPostDetail = detail ?? {
    ...post,
    blocks: [],
    meta: null,
    categories: [],
    tags: [],
  };

  const buildBlockPayload = (id: string, type: string, title: string, body: string): ContentBlock => {
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (type === "heading") {
      return { id, version: 1, type: "heading", data: { level: 2, text: cleanTitle || cleanBody } };
    }
    if (type === "faq") {
      return {
        id,
        version: 1,
        type: "faq",
        data: { question: cleanTitle, answer: cleanBody },
      };
    }
    if (type === "callout") {
      return {
        id,
        version: 1,
        type: "callout",
        data: { tone: "info", title: cleanTitle, text: cleanBody },
      };
    }
    return {
      id,
      version: 1,
      type,
      data: { ...(cleanTitle ? { title: cleanTitle } : {}), text: cleanBody || cleanTitle },
    };
  };

  const handleAppendBlock = async (e: FormEvent) => {
    e.preventDefault();
    if (blockBusy || (!newBlockTitle.trim() && !newBlockBody.trim())) return;
    setBlockBusy(true);
    setErr(null);
    try {
      const id = `blk-${Date.now().toString(36)}`;
      const block = buildBlockPayload(id, newBlockType, newBlockTitle, newBlockBody);
      const outcome = await adapter.appendPostBlock(connection, shown.id, [block]);
      onOutcomeNotice(outcome, t.blockAppendedMsg);
      setNewBlockTitle("");
      setNewBlockBody("");
      if (!outcome.pendingApproval) await loadDetail();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to append block.");
    } finally {
      setBlockBusy(false);
    }
  };

  const handleSaveBlockEdit = async (idx: number, original: ContentBlock) => {
    if (blockBusy) return;
    setBlockBusy(true);
    setErr(null);
    try {
      const next = buildBlockPayload(original.id, original.type, editTitle, editBody);
      const outcome = await adapter.replacePostBlock(connection, shown.id, idx, next);
      onOutcomeNotice(outcome, `${t.blockUpdatedMsg} #${idx + 1}`);
      setEditingIndex(null);
      if (!outcome.pendingApproval) await loadDetail();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to replace block.");
    } finally {
      setBlockBusy(false);
    }
  };

  const handleRemoveBlock = async (idx: number) => {
    if (blockBusy) return;
    setBlockBusy(true);
    setErr(null);
    try {
      const outcome = await adapter.removePostBlock(connection, shown.id, idx);
      onOutcomeNotice(outcome, t.blockRemovedMsg);
      if (!outcome.pendingApproval) await loadDetail();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to remove block.");
    } finally {
      setBlockBusy(false);
    }
  };

  const handleMoveBlock = async (idx: number, delta: -1 | 1) => {
    if (blockBusy) return;
    const target = idx + delta;
    if (target < 0 || target >= shown.blocks.length) return;
    const ids = shown.blocks.map((b) => b.id);
    const [moved] = ids.splice(idx, 1);
    ids.splice(target, 0, moved);
    setBlockBusy(true);
    setErr(null);
    try {
      const outcome = await adapter.reorderPostBlocks(connection, shown.id, ids);
      onOutcomeNotice(outcome, t.blockReorderedMsg);
      if (!outcome.pendingApproval) await loadDetail();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to reorder blocks.");
    } finally {
      setBlockBusy(false);
    }
  };

  const handleDeletePost = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteErr(null);
    try {
      const outcome = await adapter.deletePost(connection, shown.id);
      await onDeleted(shown.id, outcome);
      setConfirmDelete(false);
      onClose();
    } catch (error) {
      setDeleteErr(error instanceof Error ? error.message : "Failed to delete post.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <DrawerShell
        kind="cms-post"
        label={shown.title}
        title={shown.title}
        subtitle={`/${shown.slug} · ${shown.type}`}
        pills={
          <>
            <StatusPill tone="info" label={shown.type} />
            <PostStatusPill status={shown.status} />
            <VisibilityPill visibility={shown.visibility} />
          </>
        }
        onClose={onClose}
        menu={
          canEdit
            ? [
                {
                  key: "delete",
                  label: t.deletePostBtn,
                  destructive: true,
                  onSelect: () => setConfirmDelete(true),
                },
              ]
            : undefined
        }
        secondary={
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t.closeBtn}
          </Button>
        }
        primary={
          canEdit ? (
            <Button
              variant="primary"
              size="sm"
              disabled={loading}
              onClick={() => onEditPost(shown)}
            >
              {t.editPostBtn}
            </Button>
          ) : undefined
        }
        tabs={[
          {
            id: "detail",
            label: t.postDetailTitle,
            panel: (
              <div className="cms-form-stack">
                {err && <ErrorNotice>{err}</ErrorNotice>}
                <Detail
                  label={shown.title}
                  items={[
                    { key: "id", term: "ID", value: <span className="cms-mono">{shown.id}</span> },
                    { key: "type", term: t.colPostType, value: shown.type },
                    { key: "slug", term: t.colSlug, value: `/${shown.slug}` },
                    { key: "status", term: t.colStatus, value: shown.status },
                    { key: "vis", term: t.colVisibility, value: shown.visibility },
                    {
                      key: "publishedAt",
                      term: t.postPublishedAtLabel,
                      value: shown.publishedAt ?? "—",
                    },
                    {
                      key: "updated",
                      term: t.colUpdated,
                      value: formatShortDate(shown.updatedAt ?? shown.createdAt),
                    },
                    {
                      key: "cats",
                      term: t.postCategoriesHeading,
                      value:
                        shown.categories.length > 0
                          ? shown.categories.map((c) => c.name).join(", ")
                          : "—",
                    },
                  ]}
                />

                {shown.excerpt && (
                  <div className="cms-panel-box">
                    <h4>{t.postExcerptHeading}</h4>
                    <p className="cms-note-muted" style={{ color: "var(--color-ink-200)" }}>
                      {shown.excerpt}
                    </p>
                  </div>
                )}

                <div className="cms-panel-box">
                  <h4>{t.postSeoHeading}</h4>
                  <Detail
                    label={t.postSeoHeading}
                    items={[
                      {
                        key: "seoTitle",
                        term: t.postSeoTitleLabel,
                        value: shown.seoTitle ?? "—",
                      },
                      {
                        key: "seoDesc",
                        term: t.postSeoDescLabel,
                        value: shown.seoDescription ?? "—",
                      },
                    ]}
                  />
                </div>

                {shown.meta && Object.keys(shown.meta).length > 0 && (
                  <div className="cms-panel-box">
                    <h4>{t.postMetaHeading}</h4>
                    <pre className="cms-preview-body">{JSON.stringify(shown.meta, null, 2)}</pre>
                  </div>
                )}
              </div>
            ),
          },
          {
            id: "blocks",
            label: `${t.postBlocksHeading} (${shown.blocks.length})`,
            panel: (
              <div className="cms-form-stack">
                {err && <ErrorNotice>{err}</ErrorNotice>}
                {shown.blocks.length === 0 ? (
                  <Notice>{t.postNoBlocks}</Notice>
                ) : (
                  shown.blocks.map((blk, idx) => (
                    <div key={`${blk.id}-${idx}`} className="cms-block-card">
                      <div className="cms-row-between">
                        <div className="cms-header-meta">
                          <StatusPill tone="info" label={`#${idx + 1} · ${blk.type}`} />
                          <span className="cms-mono-muted">{blk.id}</span>
                        </div>
                        {canEdit && (
                          <div className="cms-action-bar">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={blockBusy || idx === 0}
                              onClick={() => handleMoveBlock(idx, -1)}
                            >
                              {t.moveUpBtn}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={blockBusy || idx === shown.blocks.length - 1}
                              onClick={() => handleMoveBlock(idx, 1)}
                            >
                              {t.moveDownBtn}
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={blockBusy}
                              onClick={() => {
                                setEditingIndex(idx);
                                setEditTitle(blockLabelText(blk));
                                setEditBody(blockBodyText(blk));
                              }}
                            >
                              {t.editBlockBtn}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={blockBusy}
                              onClick={() => handleRemoveBlock(idx)}
                            >
                              {t.removeBlockBtn}
                            </Button>
                          </div>
                        )}
                      </div>

                      {editingIndex === idx ? (
                        <form
                          noValidate
                          className="cms-form-stack"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSaveBlockEdit(idx, blk);
                          }}
                        >
                          <Field label={t.blockTextLabel}>
                            {(c) => (
                              <input
                                {...c}
                                className="field"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                              />
                            )}
                          </Field>
                          <Field label={t.blockBodyLabel}>
                            {(c) => (
                              <textarea
                                {...c}
                                className="field"
                                rows={3}
                                value={editBody}
                                onChange={(e) => setEditBody(e.target.value)}
                              />
                            )}
                          </Field>
                          <div className="cms-action-bar">
                            <Button variant="primary" size="sm" type="submit" disabled={blockBusy}>
                              {t.saveBlockBtn}
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              type="button"
                              onClick={() => setEditingIndex(null)}
                            >
                              {t.cancelBtn}
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <p className="cms-note-muted" style={{ color: "var(--color-ink-200)" }}>
                          {extractBlockSummary(blk)}
                        </p>
                      )}
                    </div>
                  ))
                )}

                {canEdit && (
                  <form noValidate className="cms-panel-box" onSubmit={handleAppendBlock}>
                    <h4>{t.appendBlockBtn}</h4>
                    <div className="cms-grid-2">
                      <Field label={t.blockTypeLabel}>
                        {(c) => (
                          <Select
                            {...c}
                            full
                            value={newBlockType}
                            onChange={setNewBlockType}
                            options={[
                              { value: "paragraph", label: "paragraph" },
                              { value: "heading", label: "heading" },
                              { value: "callout", label: "callout" },
                              { value: "faq", label: "faq" },
                              { value: "quote", label: "quote" },
                              { value: "cta", label: "cta" },
                            ]}
                          />
                        )}
                      </Field>
                      <Field label={t.blockTextLabel}>
                        {(c) => (
                          <input
                            {...c}
                            className="field"
                            value={newBlockTitle}
                            onChange={(e) => setNewBlockTitle(e.target.value)}
                          />
                        )}
                      </Field>
                    </div>
                    <Field label={t.blockBodyLabel}>
                      {(c) => (
                        <textarea
                          {...c}
                          className="field"
                          rows={2}
                          value={newBlockBody}
                          onChange={(e) => setNewBlockBody(e.target.value)}
                        />
                      )}
                    </Field>
                    <div>
                      <Button variant="primary" size="sm" type="submit" disabled={blockBusy}>
                        {blockBusy ? t.savingBtn : t.appendBlockBtn}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            ),
          },
        ]}
      />

      {confirmDelete && (
        <ConfirmDialog
          title={t.postDeleteConfirmTitle}
          body={t.postDeleteConfirmBody}
          confirmLabel={t.postDeleteConfirmAction}
          pending={deleting}
          error={deleteErr}
          onConfirm={handleDeletePost}
          onCancel={() => {
            setConfirmDelete(false);
            setDeleteErr(null);
          }}
        />
      )}
    </>
  );
}

export function PostFormDrawer({
  adapter,
  connection,
  editing,
  postTypes,
  categories,
  onClose,
  onSaved,
}: {
  adapter: Adapter;
  connection: ConnectionTarget;
  editing: CmsPostDetail | null;
  postTypes: CmsPostType[];
  categories: CmsCategory[];
  onClose: () => void;
  onSaved: (outcome: WriteOutcome<unknown>) => Promise<void>;
}) {
  const { t } = useLocale();
  const initialFields = {
    type: editing?.type ?? postTypes[0]?.slug ?? "blog_post",
    title: editing?.title ?? "",
    slug: editing?.slug ?? "",
    status: (editing?.status ?? "draft") as PostStatus,
    visibility: (editing?.visibility ?? "public") as VisibilityMode,
    publishedAt: editing?.publishedAt ?? "",
    excerpt: editing?.excerpt ?? "",
    seoTitle: editing?.seoTitle ?? "",
    seoDescription: editing?.seoDescription ?? "",
    categoryIds: editing?.categories.map((c) => c.id) ?? ([] as string[]),
    leadHeading: "",
    leadParagraph: "",
    metaJson: editing?.meta ? JSON.stringify(editing.meta, null, 2) : "",
  };

  const [fields, setFields] = useState(initialFields);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useUnsavedEdits(initialFields, fields);

  const selectedType = postTypes.find((pt) => pt.slug === fields.type);

  const toggleCategory = (catId: string) => {
    setFields((prev) => ({
      ...prev,
      categoryIds: prev.categoryIds.includes(catId)
        ? prev.categoryIds.filter((id) => id !== catId)
        : [...prev.categoryIds, catId],
    }));
  };

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    if (!fields.title.trim()) {
      setErr(t.titleRequiredError);
      return;
    }
    if (fields.status === "scheduled" && !fields.publishedAt.trim()) {
      setErr(t.scheduledTimestampError);
      return;
    }

    let parsedMeta: Record<string, unknown> | undefined;
    if (fields.metaJson.trim()) {
      try {
        const raw = JSON.parse(fields.metaJson) as unknown;
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
          setErr(t.invalidMetaJsonError);
          return;
        }
        parsedMeta = raw as Record<string, unknown>;
      } catch {
        setErr(t.invalidMetaJsonError);
        return;
      }
    }

    const initialBlocks: ContentBlock[] = [];
    if (!editing) {
      if (fields.leadHeading.trim()) {
        initialBlocks.push({
          id: `blk-hd-${Date.now().toString(36)}`,
          version: 1,
          type: "heading",
          data: { level: 2, text: fields.leadHeading.trim() },
        });
      }
      if (fields.leadParagraph.trim()) {
        initialBlocks.push({
          id: `blk-pg-${Date.now().toString(36)}`,
          version: 1,
          type: "paragraph",
          data: { text: fields.leadParagraph.trim() },
        });
      }
    }

    setBusy(true);
    setErr(null);
    try {
      const outcome = editing
        ? await adapter.updatePost(connection, {
            postId: editing.id,
            type: fields.type,
            title: fields.title.trim(),
            ...(fields.slug.trim() ? { slug: fields.slug.trim() } : {}),
            status: fields.status,
            visibility: fields.visibility,
            publishedAt: fields.publishedAt.trim() || null,
            excerpt: fields.excerpt.trim(),
            seoTitle: fields.seoTitle.trim(),
            seoDescription: fields.seoDescription.trim(),
            ...(selectedType?.supportsCategories !== false
              ? { categoryIds: fields.categoryIds }
              : {}),
            ...(parsedMeta ? { meta: parsedMeta } : {}),
          })
        : await adapter.createPost(connection, {
            type: fields.type,
            title: fields.title.trim(),
            ...(fields.slug.trim() ? { slug: fields.slug.trim() } : {}),
            status: fields.status,
            visibility: fields.visibility,
            ...(fields.publishedAt.trim() ? { publishedAt: fields.publishedAt.trim() } : {}),
            ...(fields.excerpt.trim() ? { excerpt: fields.excerpt.trim() } : {}),
            ...(fields.seoTitle.trim() ? { seoTitle: fields.seoTitle.trim() } : {}),
            ...(fields.seoDescription.trim()
              ? { seoDescription: fields.seoDescription.trim() }
              : {}),
            ...(selectedType?.supportsCategories !== false && fields.categoryIds.length > 0
              ? { categoryIds: fields.categoryIds }
              : {}),
            ...(initialBlocks.length > 0 ? { blocks: initialBlocks } : {}),
            ...(parsedMeta ? { meta: parsedMeta } : {}),
          });
      await onSaved(outcome);
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to save CMS post.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <DrawerShell
      kind="cms-post-form"
      label={editing ? t.postEditTitle : t.postCreateTitle}
      title={editing ? t.postEditTitle : t.postCreateTitle}
      onClose={onClose}
      tabs={[
        {
          id: "form",
          label: editing ? t.postEditTitle : t.postCreateTitle,
          panel: (
            <form id="cms-post-form" noValidate className="cms-form-stack" onSubmit={handleSubmit}>
              {err && <ErrorNotice>{err}</ErrorNotice>}
              <div className="cms-grid-2">
                <Field label={t.postTypeLabel} required>
                  {(c) => (
                    <Select
                      {...c}
                      full
                      value={fields.type}
                      onChange={(val) => setFields((f) => ({ ...f, type: val }))}
                      options={postTypes.map((pt) => ({
                        value: pt.slug,
                        label: `${pt.label} (${pt.slug})`,
                      }))}
                    />
                  )}
                </Field>
                <Field label={t.postSlugLabel}>
                  {(c) => (
                    <input
                      {...c}
                      className="field"
                      value={fields.slug}
                      onChange={(e) => setFields((f) => ({ ...f, slug: e.target.value }))}
                    />
                  )}
                </Field>
              </div>

              <Field label={t.postTitleLabel} required>
                {(c) => (
                  <input
                    {...c}
                    className="field"
                    value={fields.title}
                    onChange={(e) => setFields((f) => ({ ...f, title: e.target.value }))}
                  />
                )}
              </Field>

              <div className="cms-grid-2">
                <Field label={t.postStatusLabel}>
                  {(c) => (
                    <Select
                      {...c}
                      full
                      value={fields.status}
                      onChange={(val) => setFields((f) => ({ ...f, status: val as PostStatus }))}
                      options={[
                        { value: "draft", label: t.statusDraft },
                        { value: "published", label: t.statusPublished },
                        { value: "scheduled", label: t.statusScheduled },
                        { value: "archived", label: t.statusArchived },
                      ]}
                    />
                  )}
                </Field>
                <Field label={t.postVisibilityLabel}>
                  {(c) => (
                    <Select
                      {...c}
                      full
                      value={fields.visibility}
                      onChange={(val) =>
                        setFields((f) => ({ ...f, visibility: val as VisibilityMode }))
                      }
                      options={[
                        { value: "public", label: t.visPublic },
                        { value: "members_only", label: t.visMembersOnly },
                        { value: "private", label: t.visPrivate },
                      ]}
                    />
                  )}
                </Field>
              </div>

              {fields.status === "scheduled" && (
                <Field label={t.postPublishedAtLabel} required>
                  {(c) => (
                    <input
                      {...c}
                      className="field"
                      placeholder="2026-12-25T09:00:00Z"
                      value={fields.publishedAt}
                      onChange={(e) => setFields((f) => ({ ...f, publishedAt: e.target.value }))}
                    />
                  )}
                </Field>
              )}

              <Field label={t.postExcerptInputLabel}>
                {(c) => (
                  <textarea
                    {...c}
                    className="field"
                    rows={2}
                    value={fields.excerpt}
                    onChange={(e) => setFields((f) => ({ ...f, excerpt: e.target.value }))}
                  />
                )}
              </Field>

              {selectedType?.supportsCategories !== false && categories.length > 0 && (
                <div className="cms-panel-box">
                  <h4>{t.postCategoriesInputLabel}</h4>
                  <div className="cms-action-bar">
                    {categories.map((cat) => (
                      <label key={cat.id} className="cms-checkbox-row">
                        <input
                          type="checkbox"
                          checked={fields.categoryIds.includes(cat.id)}
                          onChange={() => toggleCategory(cat.id)}
                        />
                        <span>{cat.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {!editing && selectedType?.supportsBlocks !== false && (
                <div className="cms-panel-box">
                  <h4>{t.postBlocksHeading}</h4>
                  <Field label={t.postInitialHeadingLabel}>
                    {(c) => (
                      <input
                        {...c}
                        className="field"
                        value={fields.leadHeading}
                        onChange={(e) => setFields((f) => ({ ...f, leadHeading: e.target.value }))}
                      />
                    )}
                  </Field>
                  <Field label={t.postInitialParagraphLabel}>
                    {(c) => (
                      <textarea
                        {...c}
                        className="field"
                        rows={3}
                        value={fields.leadParagraph}
                        onChange={(e) =>
                          setFields((f) => ({ ...f, leadParagraph: e.target.value }))
                        }
                      />
                    )}
                  </Field>
                </div>
              )}

              <div className="cms-grid-2">
                <Field label={t.postSeoTitleLabel}>
                  {(c) => (
                    <input
                      {...c}
                      className="field"
                      value={fields.seoTitle}
                      onChange={(e) => setFields((f) => ({ ...f, seoTitle: e.target.value }))}
                    />
                  )}
                </Field>
                <Field label={t.postSeoDescLabel}>
                  {(c) => (
                    <input
                      {...c}
                      className="field"
                      value={fields.seoDescription}
                      onChange={(e) =>
                        setFields((f) => ({ ...f, seoDescription: e.target.value }))
                      }
                    />
                  )}
                </Field>
              </div>

              <Field label={t.postMetaJsonLabel}>
                {(c) => (
                  <textarea
                    {...c}
                    className="field"
                    rows={3}
                    placeholder="{}"
                    value={fields.metaJson}
                    onChange={(e) => setFields((f) => ({ ...f, metaJson: e.target.value }))}
                  />
                )}
              </Field>
            </form>
          ),
        },
      ]}
      secondary={
        <Button variant="secondary" size="sm" type="button" onClick={onClose}>
          {t.cancelBtn}
        </Button>
      }
      primary={
        <Button variant="primary" size="sm" type="button" disabled={busy} onClick={() => void handleSubmit()}>
          {busy ? t.savingBtn : t.saveBtn}
        </Button>
      }
    />
  );
}

export function CategoryFormDrawer({
  adapter,
  connection,
  editing,
  onClose,
  onSaved,
}: {
  adapter: Adapter;
  connection: ConnectionTarget;
  editing: CmsCategory | null;
  onClose: () => void;
  onSaved: (outcome: WriteOutcome<unknown>) => Promise<void>;
}) {
  const { t } = useLocale();
  const initialFields = {
    name: editing?.name ?? "",
    slug: editing?.slug ?? "",
    description: editing?.description ?? "",
    sortOrder: String(editing?.sortOrder ?? 0),
  };
  const [fields, setFields] = useState(initialFields);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useUnsavedEdits(initialFields, fields);

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    if (!fields.name.trim()) {
      setErr(t.nameRequiredError);
      return;
    }
    const parsedOrder = Number(fields.sortOrder);
    const sortOrder = Number.isFinite(parsedOrder) ? parsedOrder : 0;

    setBusy(true);
    setErr(null);
    try {
      const outcome = editing
        ? await adapter.updateCategory(connection, {
            categoryId: editing.id,
            name: fields.name.trim(),
            ...(fields.slug.trim() ? { slug: fields.slug.trim() } : {}),
            description: fields.description.trim() || null,
            sortOrder,
          })
        : await adapter.createCategory(connection, {
            name: fields.name.trim(),
            ...(fields.slug.trim() ? { slug: fields.slug.trim() } : {}),
            ...(fields.description.trim() ? { description: fields.description.trim() } : {}),
            sortOrder,
          });
      await onSaved(outcome);
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to save category.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <DrawerShell
      kind="cms-category-form"
      label={editing ? t.categoryEditTitle : t.categoryCreateTitle}
      title={editing ? t.categoryEditTitle : t.categoryCreateTitle}
      onClose={onClose}
      tabs={[
        {
          id: "form",
          label: editing ? t.categoryEditTitle : t.categoryCreateTitle,
          panel: (
            <form
              id="cms-category-form"
              noValidate
              className="cms-form-stack"
              onSubmit={handleSubmit}
            >
              {err && <ErrorNotice>{err}</ErrorNotice>}
              <Field label={t.categoryNameLabel} required>
                {(c) => (
                  <input
                    {...c}
                    className="field"
                    value={fields.name}
                    onChange={(e) => setFields((f) => ({ ...f, name: e.target.value }))}
                  />
                )}
              </Field>
              <div className="cms-grid-2">
                <Field label={t.categorySlugLabel}>
                  {(c) => (
                    <input
                      {...c}
                      className="field"
                      value={fields.slug}
                      onChange={(e) => setFields((f) => ({ ...f, slug: e.target.value }))}
                    />
                  )}
                </Field>
                <Field label={t.categoryOrderLabel}>
                  {(c) => (
                    <input
                      {...c}
                      className="field"
                      type="number"
                      value={fields.sortOrder}
                      onChange={(e) => setFields((f) => ({ ...f, sortOrder: e.target.value }))}
                    />
                  )}
                </Field>
              </div>
              <Field label={t.categoryDescLabel}>
                {(c) => (
                  <textarea
                    {...c}
                    className="field"
                    rows={3}
                    value={fields.description}
                    onChange={(e) => setFields((f) => ({ ...f, description: e.target.value }))}
                  />
                )}
              </Field>
            </form>
          ),
        },
      ]}
      secondary={
        <Button variant="secondary" size="sm" type="button" onClick={onClose}>
          {t.cancelBtn}
        </Button>
      }
      primary={
        <Button variant="primary" size="sm" type="button" disabled={busy} onClick={() => void handleSubmit()}>
          {busy ? t.savingBtn : t.saveBtn}
        </Button>
      }
    />
  );
}

export function PostTypeDetailDrawer({
  adapter,
  connection,
  postType,
  canEdit,
  onClose,
  onEditType,
  onDeletedType,
  onOutcomeNotice,
}: {
  adapter: Adapter;
  connection: ConnectionTarget;
  postType: CmsPostType;
  canEdit: boolean;
  onClose: () => void;
  onEditType: (pt: CmsPostType) => void;
  onDeletedType: (postTypeId: string, outcome: WriteOutcome<unknown>) => Promise<void>;
  onOutcomeNotice: (outcome: WriteOutcome<unknown>, fallback: string) => void;
}) {
  const { t } = useLocale();
  const [fields, setFields] = useState<CmsPostTypeField[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [newLabel, setNewLabel] = useState("");
  const [newKey, setNewKey] = useState("");
  const [newFieldType, setNewFieldType] = useState<PostFieldType>("text");
  const [newRequired, setNewRequired] = useState(false);
  const [newHelp, setNewHelp] = useState("");
  const [newChoices, setNewChoices] = useState("");

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  const loadFields = () => {
    setLoading(true);
    setErr(null);
    return adapter
      .listPostTypeFields(connection, postType.id)
      .then((res) => setFields(res))
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to load field schema."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErr(null);
    adapter
      .listPostTypeFields(connection, postType.id)
      .then((res) => {
        if (active) setFields(res);
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : "Failed to load field schema.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adapter, connection.id, postType.id]);

  const handleAddField = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !newLabel.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const choices = newChoices
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean)
        .map((v) => ({ label: v, value: v }));
      const outcome = await adapter.createPostTypeField(connection, {
        postTypeId: postType.id,
        label: newLabel.trim(),
        fieldType: newFieldType,
        ...(newKey.trim() ? { key: newKey.trim() } : {}),
        required: newRequired,
        ...(newHelp.trim() ? { helpText: newHelp.trim() } : {}),
        ...((newFieldType === "select" || newFieldType === "multiselect") && choices.length > 0
          ? { options: { choices } }
          : {}),
      });
      onOutcomeNotice(outcome, t.fieldAddedMsg);
      setNewLabel("");
      setNewKey("");
      setNewHelp("");
      setNewChoices("");
      setNewRequired(false);
      if (!outcome.pendingApproval) await loadFields();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to add field.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteField = async (fieldId: string) => {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      const outcome = await adapter.deletePostTypeField(connection, fieldId);
      onOutcomeNotice(outcome, t.fieldDeletedMsg);
      if (!outcome.pendingApproval) await loadFields();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to delete field.");
    } finally {
      setBusy(false);
    }
  };

  const handleMoveField = async (idx: number, delta: -1 | 1) => {
    if (busy) return;
    const target = idx + delta;
    if (target < 0 || target >= fields.length) return;
    const ids = fields.map((f) => f.id);
    const [moved] = ids.splice(idx, 1);
    ids.splice(target, 0, moved);
    setBusy(true);
    setErr(null);
    try {
      const outcome = await adapter.reorderPostTypeFields(connection, postType.id, ids);
      onOutcomeNotice(outcome, t.fieldMovedMsg);
      if (!outcome.pendingApproval) await loadFields();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to reorder fields.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteType = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteErr(null);
    try {
      const outcome = await adapter.deletePostType(connection, postType.id);
      await onDeletedType(postType.id, outcome);
      setConfirmDelete(false);
      onClose();
    } catch (error) {
      setDeleteErr(error instanceof Error ? error.message : "Failed to delete post type.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <DrawerShell
        kind="cms-post-type"
        label={postType.label}
        title={`${postType.label} (${postType.labelPlural})`}
        subtitle={postType.slug}
        pills={
          <StatusPill
            tone={postType.isBuiltIn ? "neutral" : "info"}
            label={postType.isBuiltIn ? t.builtInBadge : t.customBadge}
          />
        }
        warning={postType.isBuiltIn ? t.typeBuiltInNote : undefined}
        onClose={onClose}
        menu={
          canEdit && !postType.isBuiltIn
            ? [
                {
                  key: "delete",
                  label: t.deleteTypeBtn,
                  destructive: true,
                  onSelect: () => setConfirmDelete(true),
                },
              ]
            : undefined
        }
        secondary={
          <Button variant="secondary" size="sm" onClick={onClose}>
            {t.closeBtn}
          </Button>
        }
        primary={
          canEdit && !postType.isBuiltIn ? (
            <Button variant="primary" size="sm" onClick={() => onEditType(postType)}>
              {t.editTypeBtn}
            </Button>
          ) : undefined
        }
        tabs={[
          {
            id: "schema",
            label: t.fieldsHeading,
            panel: (
              <div className="cms-form-stack">
                {err && <ErrorNotice>{err}</ErrorNotice>}
                <Detail
                  label={postType.label}
                  items={[
                    { key: "slug", term: "Slug", value: postType.slug },
                    {
                      key: "caps",
                      term: t.colCapabilities,
                      value: [
                        postType.supportsBlocks ? "blocks" : null,
                        postType.supportsCategories ? "categories" : null,
                        postType.supportsExcerpt ? "excerpt" : null,
                        postType.supportsFeaturedImage ? "featuredImage" : null,
                        postType.supportsNesting ? "nesting" : null,
                      ]
                        .filter(Boolean)
                        .join(" · "),
                    },
                  ]}
                />

                <div className="cms-panel-box">
                  <h4>{`${t.fieldsHeading} (${loading ? "..." : fields.length})`}</h4>
                  {fields.length === 0 ? (
                    <p className="cms-note-muted">{t.noFieldsYet}</p>
                  ) : (
                    fields.map((field, idx) => (
                      <div key={field.id} className="cms-block-card">
                        <div className="cms-row-between">
                          <div className="cms-header-meta">
                            <strong style={{ color: "var(--color-ink-100)" }}>{field.label}</strong>
                            <StatusPill tone="info" label={field.fieldType} />
                            {field.required && <StatusPill tone="warn" label="required" />}
                          </div>
                          {canEdit && (
                            <div className="cms-action-bar">
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy || idx === 0}
                                onClick={() => handleMoveField(idx, -1)}
                              >
                                {t.moveUpBtn}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy || idx === fields.length - 1}
                                onClick={() => handleMoveField(idx, 1)}
                              >
                                {t.moveDownBtn}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={busy}
                                onClick={() => handleDeleteField(field.id)}
                              >
                                {t.deleteCategoryBtn}
                              </Button>
                            </div>
                          )}
                        </div>
                        <span className="cms-mono-muted">key: {field.key}</span>
                        {field.helpText && <span className="cms-note-muted">{field.helpText}</span>}
                      </div>
                    ))
                  )}
                </div>

                {canEdit && (
                  <form noValidate className="cms-panel-box" onSubmit={handleAddField}>
                    <h4>{t.addFieldHeading}</h4>
                    <div className="cms-grid-2">
                      <Field label={t.fieldLabelInput} required>
                        {(c) => (
                          <input
                            {...c}
                            className="field"
                            value={newLabel}
                            onChange={(e) => setNewLabel(e.target.value)}
                          />
                        )}
                      </Field>
                      <Field label={t.fieldKeyInput}>
                        {(c) => (
                          <input
                            {...c}
                            className="field"
                            value={newKey}
                            onChange={(e) => setNewKey(e.target.value)}
                          />
                        )}
                      </Field>
                    </div>
                    <div className="cms-grid-2">
                      <Field label={t.fieldTypeInput}>
                        {(c) => (
                          <Select
                            {...c}
                            full
                            value={newFieldType}
                            onChange={(val) => setNewFieldType(val as PostFieldType)}
                            options={FIELD_TYPES.map((ft) => ({ value: ft, label: ft }))}
                          />
                        )}
                      </Field>
                      <Field label={t.fieldHelpInput}>
                        {(c) => (
                          <input
                            {...c}
                            className="field"
                            value={newHelp}
                            onChange={(e) => setNewHelp(e.target.value)}
                          />
                        )}
                      </Field>
                    </div>
                    {(newFieldType === "select" || newFieldType === "multiselect") && (
                      <Field label={t.fieldChoicesInput}>
                        {(c) => (
                          <input
                            {...c}
                            className="field"
                            value={newChoices}
                            onChange={(e) => setNewChoices(e.target.value)}
                          />
                        )}
                      </Field>
                    )}
                    <label className="cms-checkbox-row">
                      <input
                        type="checkbox"
                        checked={newRequired}
                        onChange={(e) => setNewRequired(e.target.checked)}
                      />
                      <span>{t.fieldRequiredInput}</span>
                    </label>
                    <div>
                      <Button variant="primary" size="sm" type="submit" disabled={busy}>
                        {busy ? t.savingBtn : t.addFieldBtn}
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            ),
          },
        ]}
      />

      {confirmDelete && (
        <ConfirmDialog
          title={t.typeDeleteConfirmTitle}
          body={t.typeDeleteConfirmBody}
          confirmLabel={t.typeDeleteConfirmAction}
          pending={deleting}
          error={deleteErr}
          onConfirm={handleDeleteType}
          onCancel={() => {
            setConfirmDelete(false);
            setDeleteErr(null);
          }}
        />
      )}
    </>
  );
}

export function PostTypeFormDrawer({
  adapter,
  connection,
  editing,
  onClose,
  onSaved,
}: {
  adapter: Adapter;
  connection: ConnectionTarget;
  editing: CmsPostType | null;
  onClose: () => void;
  onSaved: (outcome: WriteOutcome<unknown>) => Promise<void>;
}) {
  const { t } = useLocale();
  const initialFields = {
    slug: editing?.slug ?? "",
    label: editing?.label ?? "",
    labelPlural: editing?.labelPlural ?? "",
    supportsCategories: editing?.supportsCategories ?? true,
    supportsFeaturedImage: editing?.supportsFeaturedImage ?? true,
    supportsNesting: editing?.supportsNesting ?? false,
    supportsExcerpt: editing?.supportsExcerpt ?? true,
    supportsBlocks: editing?.supportsBlocks ?? true,
  };
  const [fields, setFields] = useState(initialFields);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useUnsavedEdits(initialFields, fields);

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    if (!fields.label.trim() || !fields.labelPlural.trim()) {
      setErr(t.typeLabelsRequiredError);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const outcome = editing
        ? await adapter.updatePostType(connection, {
            postTypeId: editing.id,
            label: fields.label.trim(),
            labelPlural: fields.labelPlural.trim(),
            supportsCategories: fields.supportsCategories,
            supportsFeaturedImage: fields.supportsFeaturedImage,
            supportsNesting: fields.supportsNesting,
            supportsExcerpt: fields.supportsExcerpt,
            supportsBlocks: fields.supportsBlocks,
          })
        : await adapter.createPostType(connection, {
            slug: fields.slug.trim() || fields.label.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_"),
            label: fields.label.trim(),
            labelPlural: fields.labelPlural.trim(),
            supportsCategories: fields.supportsCategories,
            supportsFeaturedImage: fields.supportsFeaturedImage,
            supportsNesting: fields.supportsNesting,
            supportsExcerpt: fields.supportsExcerpt,
            supportsBlocks: fields.supportsBlocks,
          });
      await onSaved(outcome);
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to save post type.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <DrawerShell
      kind="cms-type-form"
      label={editing ? t.typeEditTitle : t.typeCreateTitle}
      title={editing ? t.typeEditTitle : t.typeCreateTitle}
      onClose={onClose}
      tabs={[
        {
          id: "form",
          label: editing ? t.typeEditTitle : t.typeCreateTitle,
          panel: (
            <form id="cms-type-form" noValidate className="cms-form-stack" onSubmit={handleSubmit}>
              {err && <ErrorNotice>{err}</ErrorNotice>}
              {!editing && (
                <Field label={t.typeSlugLabel}>
                  {(c) => (
                    <input
                      {...c}
                      className="field"
                      placeholder="case_study"
                      value={fields.slug}
                      onChange={(e) => setFields((f) => ({ ...f, slug: e.target.value }))}
                    />
                  )}
                </Field>
              )}
              <div className="cms-grid-2">
                <Field label={t.typeLabelInput} required>
                  {(c) => (
                    <input
                      {...c}
                      className="field"
                      value={fields.label}
                      onChange={(e) => setFields((f) => ({ ...f, label: e.target.value }))}
                    />
                  )}
                </Field>
                <Field label={t.typePluralLabelInput} required>
                  {(c) => (
                    <input
                      {...c}
                      className="field"
                      value={fields.labelPlural}
                      onChange={(e) => setFields((f) => ({ ...f, labelPlural: e.target.value }))}
                    />
                  )}
                </Field>
              </div>
              <div className="cms-panel-box">
                <h4>{t.colCapabilities}</h4>
                <label className="cms-checkbox-row">
                  <input
                    type="checkbox"
                    checked={fields.supportsBlocks}
                    onChange={(e) => setFields((f) => ({ ...f, supportsBlocks: e.target.checked }))}
                  />
                  <span>{t.typeSupportsBlocksLabel}</span>
                </label>
                <label className="cms-checkbox-row">
                  <input
                    type="checkbox"
                    checked={fields.supportsCategories}
                    onChange={(e) =>
                      setFields((f) => ({ ...f, supportsCategories: e.target.checked }))
                    }
                  />
                  <span>{t.typeSupportsCatsLabel}</span>
                </label>
                <label className="cms-checkbox-row">
                  <input
                    type="checkbox"
                    checked={fields.supportsExcerpt}
                    onChange={(e) => setFields((f) => ({ ...f, supportsExcerpt: e.target.checked }))}
                  />
                  <span>{t.typeSupportsExcerptLabel}</span>
                </label>
                <label className="cms-checkbox-row">
                  <input
                    type="checkbox"
                    checked={fields.supportsFeaturedImage}
                    onChange={(e) =>
                      setFields((f) => ({ ...f, supportsFeaturedImage: e.target.checked }))
                    }
                  />
                  <span>{t.typeSupportsImageLabel}</span>
                </label>
                <label className="cms-checkbox-row">
                  <input
                    type="checkbox"
                    checked={fields.supportsNesting}
                    onChange={(e) => setFields((f) => ({ ...f, supportsNesting: e.target.checked }))}
                  />
                  <span>{t.typeSupportsNestingLabel}</span>
                </label>
              </div>
            </form>
          ),
        },
      ]}
      secondary={
        <Button variant="secondary" size="sm" type="button" onClick={onClose}>
          {t.cancelBtn}
        </Button>
      }
      primary={
        <Button variant="primary" size="sm" type="button" disabled={busy} onClick={() => void handleSubmit()}>
          {busy ? t.savingBtn : t.saveBtn}
        </Button>
      }
    />
  );
}
