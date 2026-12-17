---
name: structured-content-blocks
description: Compose, append, replace, remove, and reorder CMS post content blocks safely without overwriting full articles.
---

# Structured Content Blocks

Use block-level MCP tools whenever iterating on a post's body instead of re-sending the entire `blocks` array in `update_post`:

1. **Valid block shape:** Every block must follow `{ id, version, type, data }`. Supported types are `paragraph`, `heading`, `image`, `list`, `quote`, `code`, `divider`, `spacer`, `embed`, `html`, `youtube`, `file`, `faq`, `callout`, `gallery`, `cta`, `accordion`, `product`, and `columns`.
2. **Inspect first:** Call `get_post` to inspect existing blocks, their 0-based indexes, and exact `id` values.
3. **Prefer targeted block tools:**
   - `append_post_block`: Add one or more new blocks to the end of the post.
   - `replace_post_block`: Swap a single block by 0-based `index`.
   - `remove_post_block`: Remove an obsolete block by 0-based `index`.
   - `reorder_post_blocks`: Reorder using `orderedBlockIds`, which must list every existing block ID exactly once.
4. **Clean fallbacks:** If `replace_post_block` or `reorder_post_blocks` reports a block mismatch or concurrent edit, re-fetch `get_post` before retrying.
