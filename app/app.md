---
app: cms
title: CMS & Blog
version: '0.1.1'
summary: Manage blog posts, structured pages, structured content blocks, categories, and custom post types & field schemas — Powered by FavCRM.
needs:
  connections: []
  requires:
    contracts: {app-screens: [1], screen-records: [1], screen-startup: [1]}
listing:
  tagline: Publish blog posts, compose blocks, and model custom types — FavCRM
  category: marketing
  tags: [cms, blog, content-blocks, seo, favcrm]
  icon: assets/cms.svg
  publisher:
    name: FavCRM
  about: CMS & Blog brings your editorial workspace, structured block composer, taxonomy manager, and custom content model schema into Cadence — Powered by FavCRM. Connected over public OAuth 2.1 MCP (`blog:read` / `blog:write`), it lists and filters blog posts, pages, and custom content entries, inspects and reorders typed content blocks (`paragraph`, `heading`, `faq`, `callout`, `cta`, `image`, and more), organizes post categories, and defines custom post types with structured `meta` fields validated against the company schema.
  can:
    - Filter blog posts, pages, and custom post types by status, visibility, and search query
    - Create and update posts with structured blocks, SEO metadata, categories, and custom fields
    - Append, edit, reorder, and remove individual content blocks without overwriting full documents
    - Organize post categories and define custom post types with strongly typed field schemas
  screenshots:
    - file: assets/screenshot-posts.svg
      caption: Editorial posts console with block outline and SEO metadata
    - file: assets/screenshot-types.svg
      caption: Custom content types and structured field schema builder
  changes:
    - version: '0.1.1'
      notes:
        - Trimmed manifest tagline, capability item, and screenshot caption for Admin Catalogue
    - version: '0.1.0'
      notes:
        - Initial Powered by FavCRM release with Posts & Pages, Categories, and Post Types views
        - Added structured content block append/replace/remove/reorder support via block-level MCP tools
        - Added custom post type registry and typed field schema editor with repeater and select options support
  setup: []
  data:
    stores:
      - CMS posts, content blocks, categories, custom post types, and field schemas stay in FavCRM
      - OAuth tokens are held by the Cadence host connector; this app stores no local credentials or databases
    personal: true
  i18n:
    zh-TW:
      title: CMS 與部落格
      tagline: 編輯文章與頁面、編排結構化區塊並管理自訂內容模型 — Powered by FavCRM
      summary: 透過已連結的 FavCRM 帳戶，在 Cadence 管理部落格文章、靜態頁面、內容區塊、分類以及自訂內容類型與欄位結構。
      about: CMS 與部落格將網站內容編採、結構化區塊編輯、分類目錄與自訂內容模型帶入 Cadence 工作台 — Powered by FavCRM。透過公開 OAuth 2.1 MCP（`blog:read` / `blog:write`），團隊可搜尋與篩選文章或頁面、設定 SEO 標題與描述、逐塊新增或重排內容區塊（段落、標題、FAQ、行動呼籲等）、維護分類與復原已刪除項目，並建立含型別驗證的自訂內容欄位結構。
      can:
        - 依內容類型與發佈狀態篩選文章、頁面與自訂條目，並檢視 SEO 與瀏覽設定
        - 建立與編輯結構化文章，包含區塊內容、SEO 中繼資料、分類與自訂 meta 欄位
        - 逐塊新增、替換、刪除與調整內容區塊順序，無須整篇覆寫
        - 管理文章分類（支援刪除與復原）及建立自訂內容模型與欄位架構
    zh-HK:
      title: CMS 與網誌內容
      tagline: 發佈網誌文章、編排結構化內容區塊並設定自訂內容模型 — Powered by FavCRM
      summary: 透過已連結的 FavCRM 帳戶，統一管理網誌文章、頁面、內容區塊、分類及自訂內容類型架構。
      about: CMS 與網誌內容讓團隊直接在 Cadence 管理網站內容與結構化頁面 — Powered by FavCRM。經由公開 OAuth 2.1 MCP 連接後，團隊可按發佈狀態及類型瀏覽所有內容、設定 SEO 標題與描述、逐個新增或重排結構化區塊、管理分類目錄，並自訂內容類型及欄位驗證架構；所有寫入操作均遵循授權範圍及負責人核准規則。
      can:
        - 按文章類型與發佈狀態篩選網誌、頁面及自訂內容項目
        - 建立及更新結構化文章，整合內容區塊、SEO 設定及自訂欄位資料
        - 精準新增、更新、刪除及重新排序單一內容區塊
        - 建立與維護文章分類及自訂內容類型欄位結構
---

# CMS & Blog — Powered by FavCRM

A generic editorial publishing, structured block management, and content-modeling console for
Cadence workspaces, backed by FavCRM's public OAuth 2.1 + Streamable HTTP MCP endpoint
(`https://api.favcrm.io/mcp/oauth`).

## Architecture & Trust Boundary

- **FavCRM as single source of truth:** All posts, content blocks, categories, and custom post
  type schemas remain stored in FavCRM.
- **Read vs write OAuth scopes:** Connects read-only (`blog:read`) by default and steps up to
  `blog:write` only when an owner authorizes creating, updating, deleting, or restoring posts,
  blocks, categories, or custom post types.
- **Owner-approval & concurrency safety:**
  - Unclassified CMS writes (`create_post`, `update_post`, block mutations, categories, and post types)
    respect FavCRM's OAuth autonomy policy and surface `pendingApproval` queues clearly when triggered.
  - System/built-in post types (`blog_post`, `page`) cannot be modified or deleted.
  - Protected customer-page rules in FavCRM remain enforced server-side.

## Bundled Agent Skills

1. `editorial-publishing` — Draft and organize `blog_post` / `page` entries with clean slugs, excerpts, and SEO metadata.
2. `structured-content-blocks` — Compose and edit individual blocks via `append_post_block`, `replace_post_block`, `remove_post_block`, and `reorder_post_blocks`.
3. `content-modeling` — Inspect `list_post_types` and `list_post_type_fields`, or extend custom types cleanly without stuffing JSON into `excerpt`.
