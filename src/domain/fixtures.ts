import type {
  CmsCategory,
  CmsPostDetail,
  CmsPostType,
  CmsPostTypeField,
  ContentBlock,
  McpConnectionSummary,
} from "./types";

export const SYNTHETIC_CONNECTION_FULL: McpConnectionSummary = {
  id: "conn_mcp_favcrm_synth",
  name: "FavCRM (Synthetic Demo)",
  endpoint_url: "https://api.favcrm.io/mcp/oauth",
  status: "active",
  oauth_scopes: ["blog:read", "blog:write"],
  revision: 6,
};

export const SYNTHETIC_CONNECTION_READ_ONLY: McpConnectionSummary = {
  ...SYNTHETIC_CONNECTION_FULL,
  oauth_scopes: ["blog:read"],
};

export const SYNTHETIC_POST_TYPES: CmsPostType[] = [
  {
    id: "pt-blog-post",
    slug: "blog_post",
    label: "Blog Post",
    labelPlural: "Blog Posts",
    icon: "article",
    isBuiltIn: true,
    supportsCategories: true,
    supportsFeaturedImage: true,
    supportsNesting: false,
    supportsExcerpt: true,
    supportsBlocks: true,
    sortOrder: 0,
  },
  {
    id: "pt-page",
    slug: "page",
    label: "Page",
    labelPlural: "Pages",
    icon: "file-text",
    isBuiltIn: true,
    supportsCategories: false,
    supportsFeaturedImage: true,
    supportsNesting: true,
    supportsExcerpt: true,
    supportsBlocks: true,
    sortOrder: 1,
  },
  {
    id: "pt-case-study",
    slug: "case_study",
    label: "Case Study",
    labelPlural: "Case Studies",
    icon: "award",
    isBuiltIn: false,
    supportsCategories: true,
    supportsFeaturedImage: true,
    supportsNesting: false,
    supportsExcerpt: true,
    supportsBlocks: true,
    sortOrder: 2,
  },
];

export const SYNTHETIC_POST_TYPE_FIELDS: Record<string, CmsPostTypeField[]> = {
  "pt-blog-post": [],
  "pt-page": [],
  "pt-case-study": [
    {
      id: "ptf-cs-industry",
      key: "client_industry",
      label: "Client Industry",
      fieldType: "select",
      required: true,
      options: {
        choices: [
          { label: "Retail & Hospitality", value: "retail" },
          { label: "Wellness & Studio", value: "wellness" },
          { label: "Professional Services", value: "services" },
        ],
      },
      helpText: "Sector used to group case study showcase filters.",
      sortOrder: 0,
    },
    {
      id: "ptf-cs-uplift",
      key: "conversion_uplift_pct",
      label: "Conversion Uplift (%)",
      fieldType: "number",
      required: false,
      options: null,
      helpText: "Observed percentage gain within 90 days of rollout.",
      sortOrder: 1,
    },
    {
      id: "ptf-cs-outcomes",
      key: "key_outcomes",
      label: "Key Outcomes",
      fieldType: "repeater",
      required: false,
      options: null,
      fields: [
        { key: "metric", label: "Metric", fieldType: "text", required: true },
        { key: "result", label: "Result", fieldType: "text", required: true },
      ],
      helpText: "Bullet metrics highlighted at the top of the case study.",
      sortOrder: 2,
    },
  ],
};

export const SYNTHETIC_CATEGORIES: CmsCategory[] = [
  {
    id: "cat-playbooks",
    name: "Growth Playbooks",
    slug: "growth-playbooks",
    description: "Practical customer retention and omnichannel messaging workflows.",
    sortOrder: 0,
    postCount: 2,
    createdAt: "2026-10-08T04:00:00Z",
  },
  {
    id: "cat-release-notes",
    name: "Product Releases",
    slug: "product-releases",
    description: "Feature spotlights, workspace guides, and changelog highlights.",
    sortOrder: 1,
    postCount: 1,
    createdAt: "2026-11-01T08:00:00Z",
  },
  {
    id: "cat-member-guides",
    name: "Member Guides",
    slug: "member-guides",
    description: "Policy explanations, membership tiers, and studio FAQs.",
    sortOrder: 2,
    postCount: 1,
    createdAt: "2026-11-18T06:30:00Z",
  },
];

export const SYNTHETIC_POSTS: CmsPostDetail[] = [
  {
    id: "post-retention-playbook",
    type: "blog_post",
    title: "How 60-Day Win-Back Flows Lift Repeat Visits",
    slug: "how-60-day-win-back-lifts-repeat-visits",
    excerpt:
      "Combining dynamic inactivity segments with WhatsApp utility reminders recovers dormant VIP accounts without discounting.",
    featuredImage: null,
    status: "published",
    visibility: "public",
    seoTitle: "60-Day Win-Back Playbook for Repeat Visits",
    seoDescription:
      "Step-by-step segmentation and messaging templates to re-engage inactive members at day 60.",
    publishedAt: "2026-12-01T09:00:00Z",
    parentId: null,
    sortOrder: 0,
    createdAt: "2026-11-28T05:15:00Z",
    updatedAt: "2026-12-01T09:05:00Z",
    categories: [{ id: "cat-playbooks", name: "Growth Playbooks", slug: "growth-playbooks" }],
    tags: [{ id: "tag-retention", name: "retention", slug: "retention" }],
    meta: null,
    blocks: [
      {
        id: "blk-ret-1",
        version: 1,
        type: "heading",
        data: { level: 2, text: "Spot dormant high-value buyers early" },
      },
      {
        id: "blk-ret-2",
        version: 1,
        type: "paragraph",
        data: {
          text: "Filter members whose days since last order exceed 60 while keeping VIP tiers in a separate cadence.",
        },
      },
      {
        id: "blk-ret-3",
        version: 1,
        type: "callout",
        data: {
          tone: "info",
          title: "Exclusion best practice",
          text: "Always exclude accounts that received a broadcast within the last 14 days.",
        },
      },
    ],
  },
  {
    id: "post-membership-faq",
    type: "page",
    title: "Membership Privilege & Pass FAQ",
    slug: "membership-privilege-faq",
    excerpt: "Answers to common questions about tier perks, points expiry, and digital pass usage.",
    featuredImage: null,
    status: "draft",
    visibility: "public",
    seoTitle: "Membership Perks & Pass FAQ",
    seoDescription: "Review how tier upgrades, seasonal vouchers, and QR check-ins work.",
    publishedAt: null,
    parentId: null,
    sortOrder: 1,
    createdAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-14T14:20:00Z",
    categories: [],
    tags: [],
    meta: null,
    blocks: [
      {
        id: "blk-faq-1",
        version: 1,
        type: "heading",
        data: { level: 2, text: "Frequently Asked Questions" },
      },
      {
        id: "blk-faq-2",
        version: 1,
        type: "faq",
        data: {
          question: "When do tier benefits activate?",
          answer: "Upgrades apply immediately once a qualifying order is marked paid.",
        },
      },
    ],
  },
  {
    id: "post-holiday-roadmap",
    type: "blog_post",
    title: "Q1 Seasonal Studio Launch Notes",
    slug: "q1-seasonal-studio-launch-notes",
    excerpt: "Preview of upcoming member tastings, limited workshop drops, and booking windows.",
    featuredImage: null,
    status: "scheduled",
    visibility: "members_only",
    seoTitle: "Q1 Studio Launch Schedule",
    seoDescription: "Members-only early preview of Q1 studio tastings and workshop dates.",
    publishedAt: "2026-12-22T08:00:00Z",
    parentId: null,
    sortOrder: 2,
    createdAt: "2026-12-13T07:45:00Z",
    updatedAt: "2026-12-15T06:00:00Z",
    categories: [{ id: "cat-release-notes", name: "Product Releases", slug: "product-releases" }],
    tags: [],
    meta: null,
    blocks: [
      {
        id: "blk-road-1",
        version: 1,
        type: "paragraph",
        data: { text: "Priority booking slots open 72 hours early for Silver and Gold members." },
      },
    ],
  },
  {
    id: "post-harbourside-case",
    type: "case_study",
    title: "Harbourside Tea Atelier: +34% Repeat Booking Rate",
    slug: "harbourside-tea-atelier-case-study",
    excerpt: "How structured post-visit follow-ups turned one-time workshop guests into members.",
    featuredImage: null,
    status: "published",
    visibility: "public",
    seoTitle: "Harbourside Case Study — +34% Repeat Bookings",
    seoDescription: "Explore how structured surveys and segmented invites grew repeat bookings by 34%.",
    publishedAt: "2026-11-19T06:30:00Z",
    parentId: null,
    sortOrder: 3,
    createdAt: "2026-11-15T04:00:00Z",
    updatedAt: "2026-11-19T06:35:00Z",
    categories: [{ id: "cat-playbooks", name: "Growth Playbooks", slug: "growth-playbooks" }],
    tags: [{ id: "tag-case", name: "case-study" }],
    meta: {
      client_industry: "retail",
      conversion_uplift_pct: 34,
      key_outcomes: [
        { metric: "Repeat Bookings", result: "+34%" },
        { metric: "Survey Response Rate", result: "62%" },
      ],
    },
    blocks: [
      {
        id: "blk-cs-1",
        version: 1,
        type: "quote",
        data: {
          text: "Structured audience rules cut our weekly newsletter prep from 3 hours to 15 minutes.",
        },
      },
    ],
  },
];

export interface SandboxCallResult {
  is_error?: boolean;
  structured_content?: Record<string, unknown>;
  content: Array<{ type: "text"; text: string }>;
}

export function createSyntheticCmsAdapter(
  options: { readOnlyScope?: boolean; moduleDisabled?: boolean; requireApproval?: boolean } = {},
) {
  const posts = structuredClone(SYNTHETIC_POSTS);
  const deletedPosts = new Map<string, CmsPostDetail>();
  const categories = structuredClone(SYNTHETIC_CATEGORIES);
  const deletedCategories = new Map<string, CmsCategory>();
  const postTypes = structuredClone(SYNTHETIC_POST_TYPES);
  const deletedPostTypes = new Map<string, CmsPostType>();
  const fieldsByType = structuredClone(SYNTHETIC_POST_TYPE_FIELDS);

  const readOnlyScope = options.readOnlyScope === true;
  const moduleDisabled = options.moduleDisabled === true;
  const requireApproval = options.requireApproval === true;
  let seq = 100;

  const ok = (payload: Record<string, unknown>): SandboxCallResult => ({
    structured_content: payload,
    content: [{ type: "text", text: JSON.stringify(payload) }],
  });
  const fail = (message: string): SandboxCallResult => ({
    is_error: true,
    content: [{ type: "text", text: message }],
  });

  const slugifySimple = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "entry";

  return {
    callTool(toolName: string, args: Record<string, unknown> = {}): SandboxCallResult {
      if (moduleDisabled) {
        return fail("CMS / Blog module is disabled for this workspace (MODULE_DISABLED).");
      }

      if (toolName === "list_posts") {
        let filtered = [...posts];
        if (typeof args.type === "string" && args.type) {
          filtered = filtered.filter((p) => p.type === args.type);
        }
        if (typeof args.status === "string" && args.status) {
          filtered = filtered.filter((p) => p.status === args.status);
        }
        if (typeof args.search === "string" && args.search.trim()) {
          const q = args.search.trim().toLowerCase();
          filtered = filtered.filter(
            (p) => p.title.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q),
          );
        }
        const limit = typeof args.limit === "number" ? args.limit : 20;
        return ok({ items: filtered.slice(0, limit), total: filtered.length });
      }

      if (toolName === "get_post") {
        const post = posts.find((p) => p.id === args.postId);
        if (!post) return fail("Post not found");
        return ok({ ...post });
      }

      if (toolName === "list_categories") {
        return ok({ items: [...categories] });
      }

      if (toolName === "list_post_types") {
        return ok({ items: [...postTypes] });
      }

      if (toolName === "list_post_type_fields") {
        const ptId = String(args.postTypeId ?? "");
        return ok({ items: [...(fieldsByType[ptId] ?? [])] });
      }

      if (readOnlyScope) {
        return fail("403 Forbidden: blog:write OAuth scope is required.");
      }

      if (requireApproval) {
        return ok({
          status: "pending_approval",
          approvalId: `apr-cms-${++seq}`,
          message: "Submitted CMS change to owner approval queue.",
        });
      }

      if (toolName === "create_post") {
        const id = `post-demo-${++seq}`;
        const title = String(args.title ?? "Untitled Post").trim();
        const catIds = Array.isArray(args.categoryIds) ? (args.categoryIds as string[]) : [];
        const matchedCats = categories
          .filter((c) => catIds.includes(c.id))
          .map((c) => ({ id: c.id, name: c.name, slug: c.slug }));
        const blocks = Array.isArray(args.blocks) ? (args.blocks as ContentBlock[]) : [];
        const created: CmsPostDetail = {
          id,
          type: String(args.type ?? "blog_post"),
          title,
          slug: typeof args.slug === "string" && args.slug.trim() ? args.slug.trim() : slugifySimple(title),
          excerpt: typeof args.excerpt === "string" ? args.excerpt : null,
          featuredImage: typeof args.featuredImage === "string" ? args.featuredImage : null,
          status: (args.status as CmsPostDetail["status"]) ?? "draft",
          visibility: (args.visibility as CmsPostDetail["visibility"]) ?? "public",
          seoTitle: typeof args.seoTitle === "string" ? args.seoTitle : null,
          seoDescription: typeof args.seoDescription === "string" ? args.seoDescription : null,
          publishedAt: typeof args.publishedAt === "string" ? args.publishedAt : null,
          parentId: typeof args.parentId === "string" ? args.parentId : null,
          sortOrder: typeof args.sortOrder === "number" ? args.sortOrder : posts.length,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          categories: matchedCats,
          tags: [],
          meta: (args.meta as Record<string, unknown> | undefined) ?? null,
          blocks,
        };
        posts.unshift(created);
        return ok({ ...created });
      }

      if (toolName === "update_post") {
        const idx = posts.findIndex((p) => p.id === args.postId);
        if (idx === -1) return fail("Post not found");
        const cur = posts[idx];
        const catIds = Array.isArray(args.categoryIds) ? (args.categoryIds as string[]) : null;
        posts[idx] = {
          ...cur,
          ...(typeof args.type === "string" ? { type: args.type } : {}),
          ...(typeof args.title === "string" ? { title: args.title.trim() } : {}),
          ...(typeof args.slug === "string" ? { slug: args.slug.trim() } : {}),
          ...(typeof args.status === "string" ? { status: args.status as CmsPostDetail["status"] } : {}),
          ...(typeof args.visibility === "string"
            ? { visibility: args.visibility as CmsPostDetail["visibility"] }
            : {}),
          ...(args.excerpt !== undefined ? { excerpt: args.excerpt as string | null } : {}),
          ...(args.seoTitle !== undefined ? { seoTitle: args.seoTitle as string | null } : {}),
          ...(args.seoDescription !== undefined
            ? { seoDescription: args.seoDescription as string | null }
            : {}),
          ...(args.publishedAt !== undefined ? { publishedAt: args.publishedAt as string | null } : {}),
          ...(Array.isArray(args.blocks) ? { blocks: args.blocks as ContentBlock[] } : {}),
          ...(args.meta !== undefined ? { meta: { ...(cur.meta ?? {}), ...(args.meta as Record<string, unknown>) } } : {}),
          ...(catIds
            ? {
                categories: categories
                  .filter((c) => catIds.includes(c.id))
                  .map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
              }
            : {}),
          updatedAt: new Date().toISOString(),
        };
        return ok({ postId: cur.id, updated: true });
      }

      if (toolName === "delete_post") {
        const idx = posts.findIndex((p) => p.id === args.postId);
        if (idx === -1) return fail("Post not found");
        const [removed] = posts.splice(idx, 1);
        deletedPosts.set(removed.id, removed);
        return ok({ postId: removed.id, deleted: true });
      }

      if (toolName === "restore_post") {
        const postId = String(args.postId ?? "");
        const prev = deletedPosts.get(postId);
        if (!prev) return fail("Deleted post not found");
        deletedPosts.delete(postId);
        posts.unshift(prev);
        return ok({ postId, restored: true });
      }

      if (toolName === "append_post_block") {
        const post = posts.find((p) => p.id === args.postId);
        if (!post) return fail("Post not found");
        const incoming = Array.isArray(args.blocks) ? (args.blocks as ContentBlock[]) : [];
        post.blocks = [...post.blocks, ...incoming];
        post.updatedAt = new Date().toISOString();
        return ok({ postId: post.id, blockCount: post.blocks.length });
      }

      if (toolName === "replace_post_block") {
        const post = posts.find((p) => p.id === args.postId);
        if (!post) return fail("Post not found");
        const idx = Number(args.index);
        if (!Number.isInteger(idx) || idx < 0 || idx >= post.blocks.length) {
          return fail("Block index out of range");
        }
        post.blocks[idx] = args.block as ContentBlock;
        post.updatedAt = new Date().toISOString();
        return ok({ postId: post.id, index: idx });
      }

      if (toolName === "remove_post_block") {
        const post = posts.find((p) => p.id === args.postId);
        if (!post) return fail("Post not found");
        const idx = Number(args.index);
        if (!Number.isInteger(idx) || idx < 0 || idx >= post.blocks.length) {
          return fail("Block index out of range");
        }
        post.blocks.splice(idx, 1);
        post.updatedAt = new Date().toISOString();
        return ok({ postId: post.id, blockCount: post.blocks.length });
      }

      if (toolName === "reorder_post_blocks") {
        const post = posts.find((p) => p.id === args.postId);
        if (!post) return fail("Post not found");
        const ordered = Array.isArray(args.orderedBlockIds) ? (args.orderedBlockIds as string[]) : [];
        const byId = new Map(post.blocks.map((b) => [b.id, b]));
        if (ordered.length !== post.blocks.length || ordered.some((id) => !byId.has(id))) {
          return fail("orderedBlockIds must match existing post blocks");
        }
        post.blocks = ordered.map((id) => byId.get(id)!);
        post.updatedAt = new Date().toISOString();
        return ok({ postId: post.id, blockCount: post.blocks.length });
      }

      if (toolName === "create_category") {
        const name = String(args.name ?? "New Category").trim();
        const created: CmsCategory = {
          id: `cat-demo-${++seq}`,
          name,
          slug: typeof args.slug === "string" && args.slug.trim() ? args.slug.trim() : slugifySimple(name),
          description: typeof args.description === "string" ? args.description : null,
          sortOrder: typeof args.sortOrder === "number" ? args.sortOrder : categories.length,
          postCount: 0,
          createdAt: new Date().toISOString(),
        };
        categories.push(created);
        return ok({ ...created });
      }

      if (toolName === "update_category") {
        const idx = categories.findIndex((c) => c.id === args.categoryId);
        if (idx === -1) return fail("Category not found");
        categories[idx] = {
          ...categories[idx],
          ...(typeof args.name === "string" ? { name: args.name.trim() } : {}),
          ...(typeof args.slug === "string" ? { slug: args.slug.trim() } : {}),
          ...(args.description !== undefined
            ? { description: args.description as string | null }
            : {}),
          ...(typeof args.sortOrder === "number" ? { sortOrder: args.sortOrder } : {}),
        };
        return ok({ categoryId: categories[idx].id, updated: true });
      }

      if (toolName === "delete_category") {
        const idx = categories.findIndex((c) => c.id === args.categoryId);
        if (idx === -1) return fail("Category not found");
        const [removed] = categories.splice(idx, 1);
        deletedCategories.set(removed.id, removed);
        return ok({ categoryId: removed.id, deleted: true });
      }

      if (toolName === "restore_category") {
        const categoryId = String(args.categoryId ?? "");
        const prev = deletedCategories.get(categoryId);
        if (!prev) return fail("Deleted category not found");
        deletedCategories.delete(categoryId);
        categories.push(prev);
        return ok({ categoryId, restored: true });
      }

      if (toolName === "create_post_type") {
        const label = String(args.label ?? "Custom Entry").trim();
        const slug = slugifySimple(String(args.slug || label)).replace(/-/g, "_");
        const created: CmsPostType = {
          id: `pt-demo-${++seq}`,
          slug,
          label,
          labelPlural: String(args.labelPlural ?? `${label}s`).trim(),
          icon: typeof args.icon === "string" ? args.icon : null,
          isBuiltIn: false,
          supportsCategories: args.supportsCategories !== false,
          supportsFeaturedImage: args.supportsFeaturedImage !== false,
          supportsNesting: args.supportsNesting === true,
          supportsExcerpt: args.supportsExcerpt !== false,
          supportsBlocks: args.supportsBlocks !== false,
          sortOrder: typeof args.sortOrder === "number" ? args.sortOrder : postTypes.length,
        };
        postTypes.push(created);
        fieldsByType[created.id] = [];
        return ok({ ...created });
      }

      if (toolName === "update_post_type") {
        const idx = postTypes.findIndex((t) => t.id === args.postTypeId);
        if (idx === -1) return fail("Post type not found");
        if (postTypes[idx].isBuiltIn) return fail("Built-in types cannot be modified.");
        postTypes[idx] = {
          ...postTypes[idx],
          ...(typeof args.label === "string" ? { label: args.label.trim() } : {}),
          ...(typeof args.labelPlural === "string"
            ? { labelPlural: args.labelPlural.trim() }
            : {}),
          ...(args.supportsCategories !== undefined
            ? { supportsCategories: Boolean(args.supportsCategories) }
            : {}),
          ...(args.supportsFeaturedImage !== undefined
            ? { supportsFeaturedImage: Boolean(args.supportsFeaturedImage) }
            : {}),
          ...(args.supportsNesting !== undefined
            ? { supportsNesting: Boolean(args.supportsNesting) }
            : {}),
          ...(args.supportsExcerpt !== undefined
            ? { supportsExcerpt: Boolean(args.supportsExcerpt) }
            : {}),
          ...(args.supportsBlocks !== undefined
            ? { supportsBlocks: Boolean(args.supportsBlocks) }
            : {}),
        };
        return ok({ postTypeId: postTypes[idx].id, updated: true });
      }

      if (toolName === "delete_post_type") {
        const idx = postTypes.findIndex((t) => t.id === args.postTypeId);
        if (idx === -1) return fail("Post type not found");
        if (postTypes[idx].isBuiltIn) return fail("Built-in types cannot be deleted.");
        if (posts.some((p) => p.type === postTypes[idx].slug)) {
          return fail("Cannot delete post type while posts still exist.");
        }
        const [removed] = postTypes.splice(idx, 1);
        deletedPostTypes.set(removed.id, removed);
        return ok({ postTypeId: removed.id, deleted: true });
      }

      if (toolName === "restore_post_type") {
        const postTypeId = String(args.postTypeId ?? "");
        const prev = deletedPostTypes.get(postTypeId);
        if (!prev) return fail("Deleted post type not found");
        deletedPostTypes.delete(postTypeId);
        postTypes.push(prev);
        return ok({ postTypeId, restored: true });
      }

      if (toolName === "create_post_type_field") {
        const ptId = String(args.postTypeId ?? "");
        if (!postTypes.some((t) => t.id === ptId)) return fail("Post type not found");
        const label = String(args.label ?? "Field").trim();
        const key = slugifySimple(String(args.key || label)).replace(/-/g, "_");
        const list = (fieldsByType[ptId] ??= []);
        const field: CmsPostTypeField = {
          id: `ptf-demo-${++seq}`,
          key,
          label,
          fieldType: (args.fieldType as CmsPostTypeField["fieldType"]) ?? "text",
          required: args.required === true,
          options: (args.options as Record<string, unknown> | undefined) ?? null,
          ...(Array.isArray(args.fields)
            ? { fields: args.fields as CmsPostTypeField["fields"] }
            : {}),
          helpText: typeof args.helpText === "string" ? args.helpText : null,
          sortOrder: typeof args.sortOrder === "number" ? args.sortOrder : list.length,
        };
        list.push(field);
        return ok({ ...field });
      }

      if (toolName === "update_post_type_field") {
        const fieldId = String(args.fieldId ?? "");
        for (const list of Object.values(fieldsByType)) {
          const idx = list.findIndex((f) => f.id === fieldId);
          if (idx !== -1) {
            list[idx] = {
              ...list[idx],
              ...(typeof args.label === "string" ? { label: args.label.trim() } : {}),
              ...(args.required !== undefined ? { required: Boolean(args.required) } : {}),
              ...(args.helpText !== undefined ? { helpText: args.helpText as string | null } : {}),
            };
            return ok({ fieldId, updated: true });
          }
        }
        return fail("Field not found");
      }

      if (toolName === "delete_post_type_field") {
        const fieldId = String(args.fieldId ?? "");
        for (const list of Object.values(fieldsByType)) {
          const idx = list.findIndex((f) => f.id === fieldId);
          if (idx !== -1) {
            list.splice(idx, 1);
            return ok({ fieldId, deleted: true });
          }
        }
        return fail("Field not found");
      }

      if (toolName === "reorder_post_type_fields") {
        const ptId = String(args.postTypeId ?? "");
        const list = fieldsByType[ptId];
        if (!list) return fail("Post type not found");
        const ordered = Array.isArray(args.orderedFieldIds) ? (args.orderedFieldIds as string[]) : [];
        const byId = new Map(list.map((f) => [f.id, f]));
        fieldsByType[ptId] = ordered
          .map((id, idx) => {
            const f = byId.get(id);
            return f ? { ...f, sortOrder: idx } : null;
          })
          .filter((f): f is CmsPostTypeField => f !== null);
        return ok({ postTypeId: ptId, count: fieldsByType[ptId].length });
      }

      return fail(`Unknown tool: ${toolName}`);
    },
  };
}
