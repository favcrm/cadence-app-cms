---
name: content-modeling
description: Model custom post types and structured field schemas (`create_post_type`, `create_post_type_field`) so posts validate clean JSON in `meta`.
---

# Content Modeling

Use custom post types and typed field schemas whenever a business needs structured collections (such as case studies, treatments, FAQs, or lookbooks):

1. **Check existing schemas:**
   - Call `list_post_types` to get type IDs and capability flags.
   - Call `list_post_type_fields` for a post type before calling `create_post` or `update_post` with `meta`.
2. **Built-in type rules:**
   - `blog_post` and `page` are built-in types and cannot be updated or deleted.
3. **Custom types & fields:**
   - Define custom types with `create_post_type` (`slug`, `label`, `labelPlural`, plus capability flags).
   - Add fields with `create_post_type_field` (`text`, `textarea`, `richtext`, `number`, `boolean`, `date`, `datetime`, `select`, `multiselect`, `url`, `email`, `image`, `file`, `gallery`, `attachments`, `repeater`).
   - For `select` / `multiselect`, provide `options: { choices: [{ label, value }] }`.
   - For `repeater`, include `fields: [...]` defining each child column.
   - Note that `delete_post_type` refuses deletion while posts of that type still exist.
