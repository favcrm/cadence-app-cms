import { describe, expect, test } from "bun:test";
import {
  createFavcrmMcpAdapter,
  extractBlockSummary,
  FAVCRM_CMS_READ_SCOPES,
  FAVCRM_CMS_SCOPES,
  FAVCRM_PUBLIC_MCP_ENDPOINT,
  filterCategories,
  filterPosts,
  filterPostTypes,
  hasBlogReadScope,
  hasBlogWriteScope,
  isModuleDisabledError,
  parseBlocks,
  resolveFavCrmConnection,
  unwrapMcpToolResult,
} from "../../src/domain/favcrm-mcp-adapter.ts";
import {
  createSyntheticCmsAdapter,
  SYNTHETIC_CATEGORIES,
  SYNTHETIC_CONNECTION_FULL,
  SYNTHETIC_CONNECTION_READ_ONLY,
  SYNTHETIC_POST_TYPES,
  SYNTHETIC_POSTS,
} from "../../src/domain/fixtures.ts";

describe("CMS FavCRM MCP adapter & domain helpers", () => {
  test("resolveFavCrmConnection handles unconnected, connected, read-only, ambiguous, and needs_reauth", () => {
    expect(resolveFavCrmConnection([]).state).toBe("unconnected");
    expect(resolveFavCrmConnection([SYNTHETIC_CONNECTION_READ_ONLY]).state).toBe("connected");
    expect(resolveFavCrmConnection([SYNTHETIC_CONNECTION_FULL]).state).toBe("connected");
    expect(
      resolveFavCrmConnection([{ ...SYNTHETIC_CONNECTION_FULL, oauth_scopes: [] }]).state,
    ).toBe("needs_reauth");
    expect(
      resolveFavCrmConnection([{ ...SYNTHETIC_CONNECTION_FULL, status: "revoked" }]).state,
    ).toBe("needs_reauth");
    expect(
      resolveFavCrmConnection([
        SYNTHETIC_CONNECTION_FULL,
        { ...SYNTHETIC_CONNECTION_READ_ONLY, id: "conn_second" },
      ]).state,
    ).toBe("ambiguous");

    expect(hasBlogReadScope(SYNTHETIC_CONNECTION_READ_ONLY)).toBe(true);
    expect(hasBlogWriteScope(SYNTHETIC_CONNECTION_READ_ONLY)).toBe(false);
    expect(hasBlogReadScope(SYNTHETIC_CONNECTION_FULL)).toBe(true);
    expect(hasBlogWriteScope(SYNTHETIC_CONNECTION_FULL)).toBe(true);
  });

  test("startConnect omits connection_id when requesting read vs step-up write scopes", async () => {
    const calls = [];
    const adapter = createFavcrmMcpAdapter(async (verb, args) => {
      calls.push({ verb, args });
      return { started: true };
    });

    await adapter.startConnect("posts", false, "conn_existing_123");
    await adapter.startConnect("types", true, "conn_existing_123");

    expect(calls).toHaveLength(2);
    expect(calls[0].verb).toBe("mcp.connect");
    expect(calls[0].args.endpoint_url).toBe(FAVCRM_PUBLIC_MCP_ENDPOINT);
    expect(calls[0].args.required_scopes).toEqual([...FAVCRM_CMS_READ_SCOPES]);
    expect("connection_id" in calls[0].args).toBe(false);

    expect(calls[1].args.required_scopes).toEqual([...FAVCRM_CMS_SCOPES]);
    expect(calls[1].args.section).toBe("types");
    expect("connection_id" in calls[1].args).toBe(false);
  });

  test("parseBlocks, extractBlockSummary, unwrapMcpToolResult, and isModuleDisabledError handle edge inputs", () => {
    const parsedFromJson = parseBlocks(
      JSON.stringify([{ id: "b1", version: 1, type: "heading", data: { text: "Hello World" } }]),
    );
    expect(parsedFromJson).toHaveLength(1);
    expect(parsedFromJson[0].id).toBe("b1");
    expect(extractBlockSummary(parsedFromJson[0])).toBe("Hello World");
    expect(parseBlocks("not-json")).toEqual([]);

    expect(unwrapMcpToolResult({ result: { structured_content: { total: 4 } } })).toEqual({
      total: 4,
    });
    expect(() =>
      unwrapMcpToolResult({
        result: { is_error: true, content: [{ type: "text", text: "MODULE_DISABLED" }] },
      }),
    ).toThrow("MODULE_DISABLED");

    expect(isModuleDisabledError(new Error("Blog module is not enabled"))).toBe(true);
    expect(isModuleDisabledError(new Error("Network timeout"))).toBe(false);
  });

  test("adapter executes posts, block mutations, categories, and custom post type/field operations", async () => {
    const synthetic = createSyntheticCmsAdapter({ readOnlyScope: false });
    const adapter = createFavcrmMcpAdapter(async (verb, args) => {
      if (verb === "mcp.connections.list") {
        return { connections: [SYNTHETIC_CONNECTION_FULL] };
      }
      if (verb === "mcp.call" || verb === "mcp.write") {
        const inner = args.arguments;
        const result = synthetic.callTool(inner.toolName, inner.arguments);
        return { ok: !result.is_error, result };
      }
      throw new Error(`Unexpected verb: ${verb}`);
    });

    const connRes = await adapter.listConnections();
    expect(connRes.state).toBe("connected");
    const target = { id: SYNTHETIC_CONNECTION_FULL.id, revision: 6 };

    const { items: initialPosts, total } = await adapter.listPosts(target);
    expect(total).toBeGreaterThanOrEqual(4);
    expect(initialPosts.length).toBeGreaterThanOrEqual(4);

    const detail = await adapter.getPost(target, initialPosts[0].id);
    expect(detail?.blocks.length).toBeGreaterThan(0);

    const createdPost = await adapter.createPost(target, {
      type: "blog_post",
      title: "Automated Retention Guide",
      status: "draft",
      visibility: "public",
      excerpt: "Plain text summary for search engines.",
      seoTitle: "Retention Guide",
      blocks: [
        { id: "blk-new-1", version: 1, type: "heading", data: { level: 2, text: "Overview" } },
      ],
    });
    expect(createdPost.ok).toBe(true);
    const postId = createdPost.data.id;
    expect(postId).toBeTruthy();

    const appended = await adapter.appendPostBlock(target, postId, [
      { id: "blk-new-2", version: 1, type: "paragraph", data: { text: "Body paragraph" } },
    ]);
    expect(appended.data.blockCount).toBe(2);

    const replaced = await adapter.replacePostBlock(target, postId, 1, {
      id: "blk-new-2",
      version: 1,
      type: "paragraph",
      data: { text: "Updated paragraph" },
    });
    expect(replaced.data.index).toBe(1);

    const reordered = await adapter.reorderPostBlocks(target, postId, ["blk-new-2", "blk-new-1"]);
    expect(reordered.data.blockCount).toBe(2);

    const removed = await adapter.removePostBlock(target, postId, 0);
    expect(removed.data.blockCount).toBe(1);

    const updatedPost = await adapter.updatePost(target, {
      postId,
      status: "published",
      seoDescription: "Updated description.",
    });
    expect(updatedPost.data.updated).toBe(true);

    const deletedPost = await adapter.deletePost(target, postId);
    expect(deletedPost.data.deleted).toBe(true);
    const restoredPost = await adapter.restorePost(target, postId);
    expect(restoredPost.data.restored).toBe(true);

    const cats = await adapter.listCategories(target);
    expect(cats.length).toBeGreaterThanOrEqual(3);
    const createdCat = await adapter.createCategory(target, {
      name: "Campaign Playbooks",
      description: "Tips for multi-channel campaigns.",
    });
    const catId = String(createdCat.data.id);
    expect(catId).toBeTruthy();
    expect((await adapter.updateCategory(target, { categoryId: catId, name: "Playbooks v2" })).data.updated).toBe(
      true,
    );
    expect((await adapter.deleteCategory(target, catId)).data.deleted).toBe(true);
    expect((await adapter.restoreCategory(target, catId)).data.restored).toBe(true);

    const postTypes = await adapter.listPostTypes(target);
    expect(postTypes.some((t) => t.slug === "blog_post" && t.isBuiltIn)).toBe(true);

    const createdType = await adapter.createPostType(target, {
      slug: "treatment",
      label: "Treatment",
      labelPlural: "Treatments",
    });
    const typeId = String(createdType.data.id);
    expect(typeId).toBeTruthy();

    const field1 = await adapter.createPostTypeField(target, {
      postTypeId: typeId,
      label: "Duration Minutes",
      fieldType: "number",
      required: true,
    });
    const field2 = await adapter.createPostTypeField(target, {
      postTypeId: typeId,
      label: "Focus Area",
      fieldType: "select",
      options: { choices: [{ label: "Skin", value: "skin" }] },
    });
    const fields = await adapter.listPostTypeFields(target, typeId);
    expect(fields).toHaveLength(2);

    const field1Id = String(field1.data.id);
    const field2Id = String(field2.data.id);
    expect(
      (await adapter.reorderPostTypeFields(target, typeId, [field2Id, field1Id])).data.count,
    ).toBe(2);
    expect(
      (await adapter.updatePostTypeField(target, { fieldId: field1Id, helpText: "Minutes" })).data
        .updated,
    ).toBe(true);
    expect((await adapter.deletePostTypeField(target, field1Id)).data.deleted).toBe(true);
    expect((await adapter.updatePostType(target, { postTypeId: typeId, label: "Service" })).data.updated).toBe(
      true,
    );
    expect((await adapter.deletePostType(target, typeId)).data.deleted).toBe(true);
    expect((await adapter.restorePostType(target, typeId)).data.restored).toBe(true);
  });

  test("synthetic adapter handles pendingApproval, readOnlyScope, and moduleDisabled", async () => {
    const approvalAdapter = createFavcrmMcpAdapter(async (verb, args) => {
      const synth = createSyntheticCmsAdapter({ requireApproval: true });
      if (verb === "mcp.write") {
        const inner = args.arguments;
        return { ok: true, result: synth.callTool(inner.toolName, inner.arguments) };
      }
      throw new Error(`Unexpected verb: ${verb}`);
    });
    const queued = await approvalAdapter.createPost(
      { id: SYNTHETIC_CONNECTION_FULL.id },
      { type: "blog_post", title: "Needs Approval" },
    );
    expect(queued.pendingApproval).toBe(true);
    expect(queued.approvalId).toBeTruthy();

    const readOnly = createSyntheticCmsAdapter({ readOnlyScope: true });
    expect(readOnly.callTool("create_post", { title: "Blocked" }).is_error).toBe(true);

    const disabled = createSyntheticCmsAdapter({ moduleDisabled: true });
    expect(disabled.callTool("list_posts", {}).is_error).toBe(true);
  });

  test("filters work across posts, categories, and post types", () => {
    expect(filterPosts(SYNTHETIC_POSTS, "win-back", "published", "blog_post")).toHaveLength(1);
    expect(filterPosts(SYNTHETIC_POSTS, "", "all", "case_study")).toHaveLength(1);
    expect(filterCategories(SYNTHETIC_CATEGORIES, "playbook")).toHaveLength(1);
    expect(filterPostTypes(SYNTHETIC_POST_TYPES, "case")).toHaveLength(1);
  });
});
