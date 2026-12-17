import { Button, DataTable, EmptyState } from "@cadence/screen-ui";
import { useState } from "react";
import {
  filterCategories,
  filterPosts,
  filterPostTypes,
} from "../../domain/favcrm-mcp-adapter";
import type {
  CmsCategory,
  CmsPostSummary,
  CmsPostType,
  PostStatus,
} from "../../domain/types";
import { useLocale } from "./locale";
import { formatShortDate, PostStatusPill, StatusPill, VisibilityPill } from "./uiParts";

const STATUS_OPTIONS: readonly PostStatus[] = ["published", "draft", "scheduled", "archived"];

export function PostsView({
  posts,
  postTypes,
  onSelectPost,
}: {
  posts: CmsPostSummary[];
  postTypes: CmsPostType[];
  onSelectPost: (post: CmsPostSummary) => void;
}) {
  const { t } = useLocale();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | PostStatus>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const filtered = filterPosts(posts, search, statusFilter, typeFilter);
  const publishedCount = posts.filter((p) => p.status === "published").length;
  const draftCount = posts.filter((p) => p.status === "draft").length;
  const scheduledCount = posts.filter((p) => p.status === "scheduled").length;

  return (
    <div className="s-list-region">
      <div className="s-kpi-strip">
        <div className="s-kpi-cell">
          <span className="s-kpi-label">{t.kpiTotalPosts}</span>
          <span className="s-kpi-value">{posts.length}</span>
        </div>
        <div className="s-kpi-cell">
          <span className="s-kpi-label">{t.kpiPublishedPosts}</span>
          <span className="s-kpi-value">{publishedCount}</span>
        </div>
        <div className="s-kpi-cell">
          <span className="s-kpi-label">{t.kpiDraftPosts}</span>
          <span className="s-kpi-value">{draftCount}</span>
        </div>
        <div className="s-kpi-cell">
          <span className="s-kpi-label">{t.kpiScheduledPosts}</span>
          <span className="s-kpi-value">{scheduledCount}</span>
        </div>
      </div>

      <div className="s-toolbar">
        <div className="s-toolbar-search">
          <input
            className="field"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPostsPlaceholder}
            aria-label={t.searchPostsPlaceholder}
          />
        </div>
        <div className="s-chips">
          <button
            type="button"
            className="s-chip"
            aria-pressed={typeFilter === "all"}
            onClick={() => setTypeFilter("all")}
          >
            {t.allTypesOption}
          </button>
          {postTypes.map((pt) => (
            <button
              key={pt.id}
              type="button"
              className="s-chip"
              aria-pressed={typeFilter === pt.slug}
              onClick={() => setTypeFilter(pt.slug)}
            >
              {pt.labelPlural}
            </button>
          ))}
        </div>
        <div className="s-chips">
          <button
            type="button"
            className="s-chip"
            aria-pressed={statusFilter === "all"}
            onClick={() => setStatusFilter("all")}
          >
            {t.statusAll}
          </button>
          {STATUS_OPTIONS.map((st) => (
            <button
              key={st}
              type="button"
              className="s-chip"
              aria-pressed={statusFilter === st}
              onClick={() => setStatusFilter(st)}
            >
              {st === "published"
                ? t.statusPublished
                : st === "draft"
                  ? t.statusDraft
                  : st === "scheduled"
                    ? t.statusScheduled
                    : t.statusArchived}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t.emptyPostsTitle}>{t.emptyPostsBody}</EmptyState>
      ) : (
        <DataTable<CmsPostSummary>
          label={t.postsHeadline}
          rows={filtered}
          rowKey={(row) => row.id}
          columns={[
            {
              key: "title",
              header: t.colPostTitle,
              cell: (row) => (
                <div className="cms-cell-stack">
                  <button type="button" className="s-row-link" onClick={() => onSelectPost(row)}>
                    {row.title}
                  </button>
                  <span className="cms-mono-muted">/{row.slug}</span>
                </div>
              ),
            },
            {
              key: "type",
              header: t.colPostType,
              cell: (row) => <StatusPill tone="info" label={row.type} />,
            },
            {
              key: "status",
              header: t.colStatus,
              cell: (row) => <PostStatusPill status={row.status} />,
            },
            {
              key: "visibility",
              header: t.colVisibility,
              cell: (row) => <VisibilityPill visibility={row.visibility} />,
            },
            {
              key: "updated",
              header: t.colUpdated,
              cell: (row) => (
                <span className="cms-mono-muted">
                  {formatShortDate(row.updatedAt ?? row.createdAt)}
                </span>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}

export function CategoriesView({
  categories,
  canEdit,
  onEditCategory,
  onDeleteCategory,
}: {
  categories: CmsCategory[];
  canEdit: boolean;
  onEditCategory: (category: CmsCategory) => void;
  onDeleteCategory: (category: CmsCategory) => void;
}) {
  const { t } = useLocale();
  const [search, setSearch] = useState("");
  const filtered = filterCategories(categories, search);
  const linkedPosts = categories.reduce((sum, c) => sum + (c.postCount ?? 0), 0);

  return (
    <div className="s-list-region">
      <div className="s-kpi-strip" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
        <div className="s-kpi-cell">
          <span className="s-kpi-label">{t.kpiTotalCategories}</span>
          <span className="s-kpi-value">{categories.length}</span>
        </div>
        <div className="s-kpi-cell">
          <span className="s-kpi-label">{t.kpiAssignedPosts}</span>
          <span className="s-kpi-value">{linkedPosts}</span>
        </div>
      </div>

      <div className="s-toolbar">
        <div className="s-toolbar-search">
          <input
            className="field"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchCategoriesPlaceholder}
            aria-label={t.searchCategoriesPlaceholder}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t.emptyCategoriesTitle}>{t.emptyCategoriesBody}</EmptyState>
      ) : (
        <DataTable<CmsCategory>
          label={t.categoriesHeadline}
          rows={filtered}
          rowKey={(row) => row.id}
          columns={[
            {
              key: "category",
              header: t.colCategory,
              cell: (row) => (
                <div className="cms-cell-stack">
                  <span style={{ fontWeight: 500, color: "var(--color-ink-100)" }}>{row.name}</span>
                  {row.description && <span className="cms-note-muted">{row.description}</span>}
                </div>
              ),
            },
            {
              key: "slug",
              header: t.colSlug,
              cell: (row) => <span className="cms-mono-muted">{row.slug}</span>,
            },
            {
              key: "order",
              header: t.colSortOrder,
              cell: (row) => <span className="cms-mono">{row.sortOrder}</span>,
            },
            {
              key: "actions",
              header: t.colActions,
              cell: (row) =>
                canEdit ? (
                  <div className="cms-action-bar">
                    <Button variant="secondary" size="sm" onClick={() => onEditCategory(row)}>
                      {t.editCategoryBtn}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => onDeleteCategory(row)}>
                      {t.deleteCategoryBtn}
                    </Button>
                  </div>
                ) : (
                  <span className="cms-mono-muted">—</span>
                ),
            },
          ]}
        />
      )}
    </div>
  );
}

export function PostTypesView({
  postTypes,
  onSelectType,
}: {
  postTypes: CmsPostType[];
  onSelectType: (pt: CmsPostType) => void;
}) {
  const { t } = useLocale();
  const [search, setSearch] = useState("");
  const filtered = filterPostTypes(postTypes, search);
  const builtInCount = postTypes.filter((p) => p.isBuiltIn).length;
  const customCount = postTypes.filter((p) => !p.isBuiltIn).length;

  return (
    <div className="s-list-region">
      <div className="s-kpi-strip" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        <div className="s-kpi-cell">
          <span className="s-kpi-label">{t.kpiTotalTypes}</span>
          <span className="s-kpi-value">{postTypes.length}</span>
        </div>
        <div className="s-kpi-cell">
          <span className="s-kpi-label">{t.kpiBuiltInTypes}</span>
          <span className="s-kpi-value">{builtInCount}</span>
        </div>
        <div className="s-kpi-cell">
          <span className="s-kpi-label">{t.kpiCustomTypes}</span>
          <span className="s-kpi-value">{customCount}</span>
        </div>
      </div>

      <div className="s-toolbar">
        <div className="s-toolbar-search">
          <input
            className="field"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchTypesPlaceholder}
            aria-label={t.searchTypesPlaceholder}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t.emptyTypesTitle}>{t.emptyTypesBody}</EmptyState>
      ) : (
        <DataTable<CmsPostType>
          label={t.typesHeadline}
          rows={filtered}
          rowKey={(row) => row.id}
          columns={[
            {
              key: "type",
              header: t.colTypeLabel,
              cell: (row) => (
                <div className="cms-cell-stack">
                  <button type="button" className="s-row-link" onClick={() => onSelectType(row)}>
                    {row.label} ({row.labelPlural})
                  </button>
                  <span className="cms-mono-muted">{row.slug}</span>
                </div>
              ),
            },
            {
              key: "kind",
              header: t.colKind,
              cell: (row) => (
                <StatusPill
                  tone={row.isBuiltIn ? "neutral" : "info"}
                  label={row.isBuiltIn ? t.builtInBadge : t.customBadge}
                />
              ),
            },
            {
              key: "capabilities",
              header: t.colCapabilities,
              cell: (row) => {
                const caps: string[] = [];
                if (row.supportsBlocks) caps.push("blocks");
                if (row.supportsCategories) caps.push("categories");
                if (row.supportsExcerpt) caps.push("excerpt");
                if (row.supportsFeaturedImage) caps.push("image");
                if (row.supportsNesting) caps.push("nesting");
                return <span className="cms-note-muted">{caps.join(" · ") || "—"}</span>;
              },
            },
          ]}
        />
      )}
    </div>
  );
}
