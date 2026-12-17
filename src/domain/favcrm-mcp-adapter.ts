import type { HostCall, Section } from "../bridge/services";
import type {
  CmsCategory,
  CmsCategoryRef,
  CmsPostDetail,
  CmsPostSummary,
  CmsPostType,
  CmsPostTypeField,
  CmsTagRef,
  ConnectionResolution,
  ContentBlock,
  CreateCategoryInput,
  CreatePostInput,
  CreatePostTypeFieldInput,
  CreatePostTypeInput,
  McpConnectionSummary,
  PostFieldType,
  PostStatus,
  UpdateCategoryInput,
  UpdatePostInput,
  UpdatePostTypeFieldInput,
  UpdatePostTypeInput,
  VisibilityMode,
  WriteOutcome,
} from "./types";

export const FAVCRM_PUBLIC_MCP_ENDPOINT = "https://api.favcrm.io/mcp/oauth";
export const FAVCRM_CONNECTION_NAME = "FavCRM";
export const FAVCRM_CMS_READ_SCOPES = ["blog:read"] as const;
export const FAVCRM_CMS_SCOPES = ["blog:read", "blog:write"] as const;

let keySeq = 0;
export function nextIdempotencyKey(prefix = "cms"): string {
  keySeq += 1;
  const g = typeof globalThis !== "undefined" ? globalThis : undefined;
  const uuid =
    g && typeof g.crypto?.randomUUID === "function"
      ? g.crypto.randomUUID()
      : `${Date.now().toString(36)}-${keySeq}`;
  return `${prefix}-${uuid}`;
}

function activeScopes(connection: McpConnectionSummary | null): string[] {
  if (!connection || connection.status !== "active") return [];
  return Array.isArray(connection.oauth_scopes) ? connection.oauth_scopes : [];
}

export function hasBlogReadScope(connection: McpConnectionSummary | null): boolean {
  return activeScopes(connection).includes("blog:read");
}

export function hasBlogWriteScope(connection: McpConnectionSummary | null): boolean {
  return activeScopes(connection).includes("blog:write");
}

export function isModuleDisabledError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /module.*disabled|blog.*disabled|cms.*disabled|MODULE_DISABLED|not enabled|403|forbidden|insufficient.*scope/i.test(
    msg,
  );
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : v === null || v === undefined ? fallback : String(v);
}

function asNullableString(v: unknown): string | null {
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : null;
}

function asNumber(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function asBool(v: unknown, fallback = false): boolean {
  if (typeof v === "boolean") return v;
  if (v === 1 || v === "true") return true;
  if (v === 0 || v === "false") return false;
  return fallback;
}

export function unwrapMcpToolResult(response: unknown): Record<string, unknown> {
  const root = asRecord(response);
  const result = asRecord(root?.result) ?? root;
  if (!result) throw new Error("Empty provider response");
  if (result.is_error === true || root?.is_error === true) {
    const content = Array.isArray(result.content) ? result.content : [];
    const text = content
      .map((item) => asRecord(item)?.text)
      .filter((t): t is string => typeof t === "string")
      .join(" ");
    throw new Error(text || "External provider returned an error");
  }
  const structured = asRecord(result.structured_content);
  if (structured) return structured;
  const content = Array.isArray(result.content) ? result.content : [];
  for (const item of content) {
    const entry = asRecord(item);
    if (entry && typeof entry.text === "string") {
      try {
        const parsed = JSON.parse(entry.text) as unknown;
        const obj = asRecord(parsed);
        if (obj) return obj;
        if (Array.isArray(parsed)) return { items: parsed };
      } catch {
        // ignore non-JSON text blocks
      }
    }
  }
  return result;
}

function extractArray(unwrapped: Record<string, unknown>, ...keys: string[]): unknown[] {
  if (Array.isArray(unwrapped.items)) return unwrapped.items;
  if (Array.isArray(unwrapped.data)) return unwrapped.data;
  const dataObj = asRecord(unwrapped.data);
  if (dataObj && Array.isArray(dataObj.items)) return dataObj.items;
  for (const k of keys) {
    if (dataObj && Array.isArray(dataObj[k])) return dataObj[k] as unknown[];
    if (Array.isArray(unwrapped[k])) return unwrapped[k] as unknown[];
  }
  return [];
}

function extractObject(unwrapped: Record<string, unknown>): Record<string, unknown> {
  return asRecord(unwrapped.data) ?? unwrapped;
}

function extractPendingApproval(unwrapped: Record<string, unknown>): {
  pending: boolean;
  approvalId: string | null;
  message: string | null;
} {
  const data = extractObject(unwrapped);
  const status = asString(data.status ?? unwrapped.status, "").toLowerCase();
  const approvalId = asNullableString(
    data.approvalId ??
      data.approval_id ??
      data.actionApprovalId ??
      unwrapped.approvalId ??
      unwrapped.approval_id,
  );
  const message = asNullableString(data.message ?? unwrapped.message ?? data.summary);
  return {
    pending:
      status === "pending_approval" ||
      status === "pending_review" ||
      unwrapped.pendingApproval === true ||
      Boolean(approvalId && status !== "executed" && status !== "completed"),
    approvalId,
    message,
  };
}

function normalizePostStatus(raw: unknown): PostStatus {
  const s = asString(raw, "draft").toLowerCase();
  if (s === "scheduled" || s === "published" || s === "archived") return s;
  return "draft";
}

function normalizeVisibility(raw: unknown): VisibilityMode {
  const s = asString(raw, "public").toLowerCase();
  if (s === "private" || s === "members_only") return s;
  return "public";
}

function normalizeFieldType(raw: unknown): PostFieldType {
  const s = asString(raw, "text").toLowerCase();
  const valid: readonly PostFieldType[] = [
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
  return (valid as readonly string[]).includes(s) ? (s as PostFieldType) : "text";
}

export function parseBlocks(raw: unknown): ContentBlock[] {
  let arr: unknown[] = [];
  if (Array.isArray(raw)) {
    arr = raw;
  } else if (typeof raw === "string" && raw.trim().length > 0) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) arr = parsed;
    } catch {
      return [];
    }
  }
  return arr
    .map((entry, idx) => {
      const r = asRecord(entry);
      if (!r) return null;
      return {
        id: asNullableString(r.id) ?? `blk-${idx + 1}`,
        version: asNumber(r.version, 1),
        type: asString(r.type, "paragraph"),
        data: asRecord(r.data) ?? {},
      };
    })
    .filter((b): b is ContentBlock => b !== null);
}

export function extractBlockSummary(block: ContentBlock): string {
  const d = block.data;
  const candidate =
    d.text ?? d.title ?? d.heading ?? d.label ?? d.caption ?? d.url ?? d.code ?? "";
  if (typeof candidate === "string" && candidate.trim().length > 0) {
    const clean = candidate.replace(/\s+/g, " ").trim();
    return clean.length > 90 ? `${clean.slice(0, 87)}...` : clean;
  }
  if (Array.isArray(d.items)) {
    return `${d.items.length} item(s)`;
  }
  return JSON.stringify(d).slice(0, 80);
}

function mapCategoryRef(raw: unknown): CmsCategoryRef | null {
  const r = asRecord(raw);
  const id = asNullableString(r?.id);
  if (!r || !id) return null;
  return {
    id,
    name: asString(r.name, id),
    slug: asString(r.slug, id),
  };
}

function mapTagRef(raw: unknown): CmsTagRef | null {
  const r = asRecord(raw);
  const id = asNullableString(r?.id);
  if (!r || !id) return null;
  return {
    id,
    name: asString(r.name, id),
    ...(asNullableString(r.slug) ? { slug: asString(r.slug) } : {}),
  };
}

function mapPostSummary(raw: unknown): CmsPostSummary | null {
  const r = asRecord(raw);
  const id = asNullableString(r?.id ?? r?.postId);
  if (!r || !id) return null;
  return {
    id,
    type: asString(r.type, "blog_post"),
    title: asString(r.title, `Post ${id}`),
    slug: asString(r.slug, id),
    excerpt: asNullableString(r.excerpt),
    featuredImage: asNullableString(r.featuredImage ?? r.featured_image),
    status: normalizePostStatus(r.status),
    visibility: normalizeVisibility(r.visibility),
    seoTitle: asNullableString(r.seoTitle ?? r.seo_title),
    seoDescription: asNullableString(r.seoDescription ?? r.seo_description),
    publishedAt: asNullableString(r.publishedAt ?? r.published_at),
    parentId: asNullableString(r.parentId ?? r.parent_id),
    sortOrder: asNumber(r.sortOrder ?? r.sort_order, 0),
    createdAt: asString(r.createdAt ?? r.created_at, ""),
    updatedAt: asNullableString(r.updatedAt ?? r.updated_at),
  };
}

function mapPostDetail(raw: unknown): CmsPostDetail | null {
  const base = mapPostSummary(raw);
  const r = asRecord(raw);
  if (!base || !r) return null;
  let meta = asRecord(r.meta);
  if (!meta && typeof r.meta === "string" && r.meta.trim().startsWith("{")) {
    try {
      meta = asRecord(JSON.parse(r.meta));
    } catch {
      meta = null;
    }
  }
  const categories = Array.isArray(r.categories)
    ? r.categories.map(mapCategoryRef).filter((c): c is CmsCategoryRef => c !== null)
    : [];
  const tags = Array.isArray(r.tags)
    ? r.tags.map(mapTagRef).filter((t): t is CmsTagRef => t !== null)
    : [];
  return {
    ...base,
    blocks: parseBlocks(r.blocks),
    meta,
    categories,
    tags,
  };
}

function mapCategory(raw: unknown): CmsCategory | null {
  const r = asRecord(raw);
  const id = asNullableString(r?.id ?? r?.categoryId);
  if (!r || !id) return null;
  return {
    id,
    name: asString(r.name, id),
    slug: asString(r.slug, id),
    description: asNullableString(r.description),
    sortOrder: asNumber(r.sortOrder ?? r.sort_order, 0),
    ...(r.postCount !== undefined ? { postCount: asNumber(r.postCount, 0) } : {}),
    createdAt: asString(r.createdAt ?? r.created_at, ""),
  };
}

function mapPostType(raw: unknown): CmsPostType | null {
  const r = asRecord(raw);
  const id = asNullableString(r?.id ?? r?.postTypeId);
  const slug = asNullableString(r?.slug);
  if (!r || !id || !slug) return null;
  const builtIn = slug === "blog_post" || slug === "page" || asBool(r.isBuiltIn ?? r.is_built_in);
  return {
    id,
    slug,
    label: asString(r.label, slug),
    labelPlural: asString(r.labelPlural ?? r.label_plural, asString(r.label, slug)),
    icon: asNullableString(r.icon),
    isBuiltIn: builtIn,
    supportsCategories: asBool(r.supportsCategories ?? r.supports_categories, true),
    supportsFeaturedImage: asBool(r.supportsFeaturedImage ?? r.supports_featured_image, true),
    supportsNesting: asBool(r.supportsNesting ?? r.supports_nesting, false),
    supportsExcerpt: asBool(r.supportsExcerpt ?? r.supports_excerpt, true),
    supportsBlocks: asBool(r.supportsBlocks ?? r.supports_blocks, true),
    sortOrder: asNumber(r.sortOrder ?? r.sort_order, 0),
  };
}

function mapPostTypeField(raw: unknown): CmsPostTypeField | null {
  const r = asRecord(raw);
  const id = asNullableString(r?.id ?? r?.fieldId);
  const key = asNullableString(r?.key);
  if (!r || !id || !key) return null;
  const rawChildren = Array.isArray(r.fields) ? r.fields : undefined;
  return {
    id,
    key,
    label: asString(r.label, key),
    fieldType: normalizeFieldType(r.fieldType ?? r.field_type),
    required: asBool(r.required, false),
    options: asRecord(r.options),
    ...(rawChildren
      ? {
          fields: rawChildren
            .map((child) => asRecord(child))
            .filter((child): child is Record<string, unknown> => child !== null)
            .map((child) => ({
              key: asNullableString(child.key) ?? undefined,
              label: asString(child.label, asString(child.key, "Field")),
              fieldType: normalizeFieldType(child.fieldType ?? child.field_type),
              required: asBool(child.required, false),
              options: asRecord(child.options),
              helpText: asNullableString(child.helpText ?? child.help_text),
              sortOrder: asNumber(child.sortOrder ?? child.sort_order, 0),
            })),
        }
      : {}),
    helpText: asNullableString(r.helpText ?? r.help_text),
    sortOrder: asNumber(r.sortOrder ?? r.sort_order, 0),
  };
}

export function resolveFavCrmConnection(
  connections: readonly McpConnectionSummary[],
): ConnectionResolution {
  const normalized = connections.filter((c) => {
    const endpoint = String(c.endpoint_url ?? "").replace(/\/+$/, "");
    return endpoint === FAVCRM_PUBLIC_MCP_ENDPOINT;
  });
  if (normalized.length === 0) {
    return { state: "unconnected", connection: null };
  }
  const active = normalized.filter((c) => c.status === "active");
  if (active.length > 1) {
    return {
      state: "ambiguous",
      connection: active[0] ?? null,
      message: "Multiple active provider connectors match this workspace.",
    };
  }
  if (active.length === 1) {
    const conn = active[0];
    if (!hasBlogReadScope(conn)) {
      return { state: "needs_reauth", connection: conn };
    }
    return { state: "connected", connection: conn };
  }
  return { state: "needs_reauth", connection: normalized[0] ?? null };
}

export function filterPosts(
  posts: readonly CmsPostSummary[],
  search: string,
  statusFilter: "all" | PostStatus,
  typeFilter: string,
): CmsPostSummary[] {
  const q = search.trim().toLowerCase();
  return posts.filter((p) => {
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    if (typeFilter !== "all" && p.type !== typeFilter) return false;
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q) ||
      (p.excerpt ?? "").toLowerCase().includes(q)
    );
  });
}

export function filterCategories(
  categories: readonly CmsCategory[],
  search: string,
): CmsCategory[] {
  const q = search.trim().toLowerCase();
  if (!q) return [...categories];
  return categories.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.slug.toLowerCase().includes(q) ||
      (c.description ?? "").toLowerCase().includes(q),
  );
}

export function filterPostTypes(
  types: readonly CmsPostType[],
  search: string,
): CmsPostType[] {
  const q = search.trim().toLowerCase();
  if (!q) return [...types];
  return types.filter(
    (t) =>
      t.label.toLowerCase().includes(q) ||
      t.labelPlural.toLowerCase().includes(q) ||
      t.slug.toLowerCase().includes(q),
  );
}

export type ConnectionTarget = { id: string; revision?: number };

export function createFavcrmMcpAdapter(call: HostCall) {
  const runRead = async (
    target: ConnectionTarget,
    toolName: string,
    args: Record<string, unknown> = {},
  ): Promise<Record<string, unknown>> => {
    const raw = await call(
      "mcp.call",
      {
        connection_id: target.id,
        tool_name: "execute_tool",
        arguments: { toolName, arguments: args },
        ...(target.revision !== undefined ? { expected_revision: target.revision } : {}),
      },
      { keepAliveOnForbidden: true },
    );
    return unwrapMcpToolResult(raw);
  };

  const runWrite = async (
    target: ConnectionTarget,
    toolName: string,
    args: Record<string, unknown>,
    idempotencyPrefix: string,
  ): Promise<Record<string, unknown>> => {
    const idempotencyKey = nextIdempotencyKey(idempotencyPrefix);
    const raw = await call(
      "mcp.write",
      {
        connection_id: target.id,
        tool_name: "request_action",
        arguments: { toolName, arguments: args, idempotencyKey },
        ...(target.revision !== undefined ? { expected_revision: target.revision } : {}),
        idempotency_key: idempotencyKey,
      },
      { keepAliveOnForbidden: true },
    );
    return unwrapMcpToolResult(raw);
  };

  const toOutcome = <T>(
    unwrapped: Record<string, unknown>,
    mapper: (data: Record<string, unknown>) => T,
  ): WriteOutcome<T> => {
    const approval = extractPendingApproval(unwrapped);
    const data = extractObject(unwrapped);
    return {
      ok: true,
      pendingApproval: approval.pending,
      approvalId: approval.approvalId,
      message: approval.message,
      data: mapper(data),
    };
  };

  return {
    async listConnections(): Promise<ConnectionResolution> {
      try {
        const res = asRecord(
          await call(
            "mcp.connections.list",
            { endpoint_url: FAVCRM_PUBLIC_MCP_ENDPOINT },
            { keepAliveOnForbidden: true },
          ),
        );
        const rows = Array.isArray(res?.connections)
          ? (res.connections as McpConnectionSummary[])
          : [];
        return resolveFavCrmConnection(rows);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not check external connections.";
        return { state: "refused", connection: null, message: msg };
      }
    },

    /**
     * Intentionally omit connection_id when requesting required_scopes so
     * Cadence starts a clean OAuth step-up consent rather than reusing an old token.
     */
    async startConnect(section: Section, writeScopes = false, _connectionId?: string | null) {
      const scopes = writeScopes ? [...FAVCRM_CMS_SCOPES] : [...FAVCRM_CMS_READ_SCOPES];
      return await call(
        "mcp.connect",
        {
          endpoint_url: FAVCRM_PUBLIC_MCP_ENDPOINT,
          name: FAVCRM_CONNECTION_NAME,
          required_scopes: scopes,
          section,
        },
        { keepAliveOnForbidden: true },
      );
    },

    async listPosts(
      conn: ConnectionTarget,
      params: { type?: string; status?: PostStatus; search?: string; limit?: number } = {},
    ): Promise<{ items: CmsPostSummary[]; total: number }> {
      const unwrapped = await runRead(conn, "list_posts", {
        ...(params.type ? { type: params.type } : {}),
        ...(params.status ? { status: params.status } : {}),
        ...(params.search?.trim() ? { search: params.search.trim() } : {}),
        limit: params.limit ?? 50,
      });
      const items = extractArray(unwrapped, "posts", "items", "rows")
        .map(mapPostSummary)
        .filter((p): p is CmsPostSummary => p !== null);
      const rootObj = extractObject(unwrapped);
      return { items, total: asNumber(rootObj.total ?? unwrapped.total, items.length) };
    },

    async getPost(conn: ConnectionTarget, postId: string): Promise<CmsPostDetail | null> {
      const unwrapped = await runRead(conn, "get_post", { postId });
      return mapPostDetail(extractObject(unwrapped));
    },

    async createPost(
      conn: ConnectionTarget,
      input: CreatePostInput,
    ): Promise<WriteOutcome<{ id: string }>> {
      const unwrapped = await runWrite(
        conn,
        "create_post",
        {
          type: input.type,
          title: input.title.trim(),
          ...(input.slug?.trim() ? { slug: input.slug.trim() } : {}),
          ...(input.blocks?.length ? { blocks: input.blocks } : {}),
          ...(input.excerpt?.trim() ? { excerpt: input.excerpt.trim() } : {}),
          ...(input.featuredImage?.trim() ? { featuredImage: input.featuredImage.trim() } : {}),
          ...(input.status ? { status: input.status } : {}),
          ...(input.visibility ? { visibility: input.visibility } : {}),
          ...(input.categoryIds?.length ? { categoryIds: input.categoryIds } : {}),
          ...(input.tagIds?.length ? { tagIds: input.tagIds } : {}),
          ...(input.meta ? { meta: input.meta } : {}),
          ...(input.seoTitle?.trim() ? { seoTitle: input.seoTitle.trim() } : {}),
          ...(input.seoDescription?.trim() ? { seoDescription: input.seoDescription.trim() } : {}),
          ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          ...(input.publishedAt !== undefined ? { publishedAt: input.publishedAt } : {}),
        },
        "cms-post-create",
      );
      return toOutcome(unwrapped, (data) => ({
        id: asString(data.id ?? data.postId, ""),
      }));
    },

    async updatePost(
      conn: ConnectionTarget,
      input: UpdatePostInput,
    ): Promise<WriteOutcome<{ postId: string; updated: boolean }>> {
      const unwrapped = await runWrite(
        conn,
        "update_post",
        {
          postId: input.postId,
          ...(input.type !== undefined ? { type: input.type } : {}),
          ...(input.title !== undefined ? { title: input.title.trim() } : {}),
          ...(input.slug !== undefined ? { slug: input.slug.trim() } : {}),
          ...(input.blocks !== undefined ? { blocks: input.blocks } : {}),
          ...(input.featuredImage !== undefined ? { featuredImage: input.featuredImage } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
          ...(input.excerpt !== undefined ? { excerpt: input.excerpt } : {}),
          ...(input.categoryIds !== undefined ? { categoryIds: input.categoryIds } : {}),
          ...(input.tagIds !== undefined ? { tagIds: input.tagIds } : {}),
          ...(input.meta !== undefined ? { meta: input.meta } : {}),
          ...(input.seoTitle !== undefined ? { seoTitle: input.seoTitle } : {}),
          ...(input.seoDescription !== undefined ? { seoDescription: input.seoDescription } : {}),
          ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          ...(input.publishedAt !== undefined ? { publishedAt: input.publishedAt } : {}),
        },
        "cms-post-upd",
      );
      return toOutcome(unwrapped, (data) => ({
        postId: asString(data.postId ?? input.postId, input.postId),
        updated: data.updated !== false,
      }));
    },

    async deletePost(
      conn: ConnectionTarget,
      postId: string,
    ): Promise<WriteOutcome<{ postId: string; deleted: boolean }>> {
      const unwrapped = await runWrite(conn, "delete_post", { postId }, "cms-post-del");
      return toOutcome(unwrapped, (data) => ({
        postId: asString(data.postId ?? postId, postId),
        deleted: data.deleted !== false,
      }));
    },

    async restorePost(
      conn: ConnectionTarget,
      postId: string,
    ): Promise<WriteOutcome<{ postId: string; restored: boolean }>> {
      const unwrapped = await runWrite(conn, "restore_post", { postId }, "cms-post-res");
      return toOutcome(unwrapped, (data) => ({
        postId: asString(data.postId ?? postId, postId),
        restored: data.restored !== false,
      }));
    },

    async appendPostBlock(
      conn: ConnectionTarget,
      postId: string,
      blocks: readonly ContentBlock[],
    ): Promise<WriteOutcome<{ postId: string; blockCount: number }>> {
      const unwrapped = await runWrite(
        conn,
        "append_post_block",
        { postId, blocks: [...blocks] },
        "cms-blk-app",
      );
      return toOutcome(unwrapped, (data) => ({
        postId: asString(data.postId ?? postId, postId),
        blockCount: asNumber(data.blockCount, blocks.length),
      }));
    },

    async replacePostBlock(
      conn: ConnectionTarget,
      postId: string,
      index: number,
      block: ContentBlock,
    ): Promise<WriteOutcome<{ postId: string; index: number }>> {
      const unwrapped = await runWrite(
        conn,
        "replace_post_block",
        { postId, index, block },
        "cms-blk-rep",
      );
      return toOutcome(unwrapped, (data) => ({
        postId: asString(data.postId ?? postId, postId),
        index: asNumber(data.index, index),
      }));
    },

    async removePostBlock(
      conn: ConnectionTarget,
      postId: string,
      index: number,
    ): Promise<WriteOutcome<{ postId: string; blockCount: number }>> {
      const unwrapped = await runWrite(
        conn,
        "remove_post_block",
        { postId, index },
        "cms-blk-rem",
      );
      return toOutcome(unwrapped, (data) => ({
        postId: asString(data.postId ?? postId, postId),
        blockCount: asNumber(data.blockCount, 0),
      }));
    },

    async reorderPostBlocks(
      conn: ConnectionTarget,
      postId: string,
      orderedBlockIds: readonly string[],
    ): Promise<WriteOutcome<{ postId: string; blockCount: number }>> {
      const unwrapped = await runWrite(
        conn,
        "reorder_post_blocks",
        { postId, orderedBlockIds: [...orderedBlockIds] },
        "cms-blk-ord",
      );
      return toOutcome(unwrapped, (data) => ({
        postId: asString(data.postId ?? postId, postId),
        blockCount: asNumber(data.blockCount, orderedBlockIds.length),
      }));
    },

    async listCategories(conn: ConnectionTarget): Promise<CmsCategory[]> {
      const unwrapped = await runRead(conn, "list_categories", {});
      return extractArray(unwrapped, "categories", "items", "rows")
        .map(mapCategory)
        .filter((c): c is CmsCategory => c !== null);
    },

    async createCategory(
      conn: ConnectionTarget,
      input: CreateCategoryInput,
    ): Promise<WriteOutcome<CmsCategory | Record<string, unknown>>> {
      const unwrapped = await runWrite(
        conn,
        "create_category",
        {
          name: input.name.trim(),
          ...(input.slug?.trim() ? { slug: input.slug.trim() } : {}),
          ...(input.description?.trim() ? { description: input.description.trim() } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
        "cms-cat-create",
      );
      return toOutcome(unwrapped, (data) => mapCategory(data) ?? data);
    },

    async updateCategory(
      conn: ConnectionTarget,
      input: UpdateCategoryInput,
    ): Promise<WriteOutcome<{ categoryId: string; updated: boolean }>> {
      const unwrapped = await runWrite(
        conn,
        "update_category",
        {
          categoryId: input.categoryId,
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.slug !== undefined ? { slug: input.slug.trim() } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
        "cms-cat-upd",
      );
      return toOutcome(unwrapped, (data) => ({
        categoryId: asString(data.categoryId ?? input.categoryId, input.categoryId),
        updated: data.updated !== false,
      }));
    },

    async deleteCategory(
      conn: ConnectionTarget,
      categoryId: string,
    ): Promise<WriteOutcome<{ categoryId: string; deleted: boolean }>> {
      const unwrapped = await runWrite(
        conn,
        "delete_category",
        { categoryId },
        "cms-cat-del",
      );
      return toOutcome(unwrapped, (data) => ({
        categoryId: asString(data.categoryId ?? categoryId, categoryId),
        deleted: data.deleted !== false,
      }));
    },

    async restoreCategory(
      conn: ConnectionTarget,
      categoryId: string,
    ): Promise<WriteOutcome<{ categoryId: string; restored: boolean }>> {
      const unwrapped = await runWrite(
        conn,
        "restore_category",
        { categoryId },
        "cms-cat-res",
      );
      return toOutcome(unwrapped, (data) => ({
        categoryId: asString(data.categoryId ?? categoryId, categoryId),
        restored: data.restored !== false,
      }));
    },

    async listPostTypes(conn: ConnectionTarget): Promise<CmsPostType[]> {
      const unwrapped = await runRead(conn, "list_post_types", {});
      return extractArray(unwrapped, "types", "postTypes", "items", "rows")
        .map(mapPostType)
        .filter((t): t is CmsPostType => t !== null);
    },

    async listPostTypeFields(
      conn: ConnectionTarget,
      postTypeId: string,
    ): Promise<CmsPostTypeField[]> {
      const unwrapped = await runRead(conn, "list_post_type_fields", { postTypeId });
      return extractArray(unwrapped, "fields", "items", "rows")
        .map(mapPostTypeField)
        .filter((f): f is CmsPostTypeField => f !== null);
    },

    async createPostType(
      conn: ConnectionTarget,
      input: CreatePostTypeInput,
    ): Promise<WriteOutcome<CmsPostType | Record<string, unknown>>> {
      const unwrapped = await runWrite(
        conn,
        "create_post_type",
        {
          slug: (input.slug ?? "").trim(),
          label: input.label.trim(),
          labelPlural: input.labelPlural.trim(),
          ...(input.icon !== undefined ? { icon: input.icon } : {}),
          ...(input.supportsCategories !== undefined
            ? { supportsCategories: input.supportsCategories }
            : {}),
          ...(input.supportsFeaturedImage !== undefined
            ? { supportsFeaturedImage: input.supportsFeaturedImage }
            : {}),
          ...(input.supportsNesting !== undefined
            ? { supportsNesting: input.supportsNesting }
            : {}),
          ...(input.supportsExcerpt !== undefined
            ? { supportsExcerpt: input.supportsExcerpt }
            : {}),
          ...(input.supportsBlocks !== undefined ? { supportsBlocks: input.supportsBlocks } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
        "cms-pt-create",
      );
      return toOutcome(unwrapped, (data) => mapPostType(data) ?? data);
    },

    async updatePostType(
      conn: ConnectionTarget,
      input: UpdatePostTypeInput,
    ): Promise<WriteOutcome<{ postTypeId: string; updated: boolean }>> {
      const unwrapped = await runWrite(
        conn,
        "update_post_type",
        {
          postTypeId: input.postTypeId,
          ...(input.label !== undefined ? { label: input.label.trim() } : {}),
          ...(input.labelPlural !== undefined ? { labelPlural: input.labelPlural.trim() } : {}),
          ...(input.icon !== undefined ? { icon: input.icon } : {}),
          ...(input.supportsCategories !== undefined
            ? { supportsCategories: input.supportsCategories }
            : {}),
          ...(input.supportsFeaturedImage !== undefined
            ? { supportsFeaturedImage: input.supportsFeaturedImage }
            : {}),
          ...(input.supportsNesting !== undefined
            ? { supportsNesting: input.supportsNesting }
            : {}),
          ...(input.supportsExcerpt !== undefined
            ? { supportsExcerpt: input.supportsExcerpt }
            : {}),
          ...(input.supportsBlocks !== undefined ? { supportsBlocks: input.supportsBlocks } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
        "cms-pt-upd",
      );
      return toOutcome(unwrapped, (data) => ({
        postTypeId: asString(data.postTypeId ?? input.postTypeId, input.postTypeId),
        updated: data.updated !== false,
      }));
    },

    async deletePostType(
      conn: ConnectionTarget,
      postTypeId: string,
    ): Promise<WriteOutcome<{ postTypeId: string; deleted: boolean }>> {
      const unwrapped = await runWrite(conn, "delete_post_type", { postTypeId }, "cms-pt-del");
      return toOutcome(unwrapped, (data) => ({
        postTypeId: asString(data.postTypeId ?? postTypeId, postTypeId),
        deleted: data.deleted !== false,
      }));
    },

    async restorePostType(
      conn: ConnectionTarget,
      postTypeId: string,
    ): Promise<WriteOutcome<{ postTypeId: string; restored: boolean }>> {
      const unwrapped = await runWrite(
        conn,
        "restore_post_type",
        { postTypeId },
        "cms-pt-res",
      );
      return toOutcome(unwrapped, (data) => ({
        postTypeId: asString(data.postTypeId ?? postTypeId, postTypeId),
        restored: data.restored !== false,
      }));
    },

    async createPostTypeField(
      conn: ConnectionTarget,
      input: CreatePostTypeFieldInput,
    ): Promise<WriteOutcome<CmsPostTypeField | Record<string, unknown>>> {
      const unwrapped = await runWrite(
        conn,
        "create_post_type_field",
        {
          postTypeId: input.postTypeId,
          label: input.label.trim(),
          fieldType: input.fieldType,
          ...(input.key?.trim() ? { key: input.key.trim() } : {}),
          ...(input.required !== undefined ? { required: input.required } : {}),
          ...(input.helpText?.trim() ? { helpText: input.helpText.trim() } : {}),
          ...(input.options ? { options: input.options } : {}),
          ...(input.fields?.length ? { fields: input.fields } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
        "cms-ptf-create",
      );
      return toOutcome(unwrapped, (data) => mapPostTypeField(data) ?? data);
    },

    async updatePostTypeField(
      conn: ConnectionTarget,
      input: UpdatePostTypeFieldInput,
    ): Promise<WriteOutcome<{ fieldId: string; updated: boolean }>> {
      const unwrapped = await runWrite(
        conn,
        "update_post_type_field",
        {
          fieldId: input.fieldId,
          ...(input.label !== undefined ? { label: input.label.trim() } : {}),
          ...(input.fieldType !== undefined ? { fieldType: input.fieldType } : {}),
          ...(input.required !== undefined ? { required: input.required } : {}),
          ...(input.helpText !== undefined ? { helpText: input.helpText } : {}),
          ...(input.options !== undefined ? { options: input.options } : {}),
          ...(input.fields !== undefined ? { fields: input.fields } : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
        "cms-ptf-upd",
      );
      return toOutcome(unwrapped, (data) => ({
        fieldId: asString(data.fieldId ?? input.fieldId, input.fieldId),
        updated: data.updated !== false,
      }));
    },

    async deletePostTypeField(
      conn: ConnectionTarget,
      fieldId: string,
    ): Promise<WriteOutcome<{ fieldId: string; deleted: boolean }>> {
      const unwrapped = await runWrite(
        conn,
        "delete_post_type_field",
        { fieldId },
        "cms-ptf-del",
      );
      return toOutcome(unwrapped, (data) => ({
        fieldId: asString(data.fieldId ?? fieldId, fieldId),
        deleted: data.deleted !== false,
      }));
    },

    async reorderPostTypeFields(
      conn: ConnectionTarget,
      postTypeId: string,
      orderedFieldIds: readonly string[],
    ): Promise<WriteOutcome<{ postTypeId: string; count: number }>> {
      const unwrapped = await runWrite(
        conn,
        "reorder_post_type_fields",
        { postTypeId, orderedFieldIds: [...orderedFieldIds] },
        "cms-ptf-ord",
      );
      return toOutcome(unwrapped, (data) => ({
        postTypeId: asString(data.postTypeId ?? postTypeId, postTypeId),
        count: asNumber(data.count, orderedFieldIds.length),
      }));
    },
  };
}
