---
name: editorial-publishing
description: Draft, review, and organize CMS blog posts, landing pages, and SEO metadata over FavCRM OAuth MCP (`blog:read`, `blog:write`).
---

# Editorial Publishing

Follow this workflow when managing CMS posts and categories via FavCRM MCP tools:

1. **Discover available models first:**
   - Call `list_post_types` to confirm valid `type` slugs (built-in `blog_post` and `page`, plus any merchant-defined types) and inspect whether `supportsCategories`, `supportsExcerpt`, or `supportsBlocks` are enabled.
   - Call `list_categories` before assigning `categoryIds`.
2. **Draft cleanly with real structure:**
   - Keep `excerpt` as a concise **plain-text summary** (or omit it so FavCRM derives it from the first block). Never store JSON or serialized configs inside `excerpt` — structured fields belong in `meta`.
   - Always supply `seoTitle` (concise, search-intent matched) and `seoDescription` (~120–155 characters) alongside `visibility` (`public`, `private`, or `members_only`).
   - When setting `status: "scheduled"`, always include an ISO 8601 `publishedAt` timestamp.
3. **Safe edits & recovery:**
   - Prefer updating only changed fields in `update_post`.
   - Soft-deleted entries can be restored with `restore_post` or `restore_category`.
   - Respect FavCRM approval queues whenever `create_post` / `update_post` returns `pendingApproval`.
