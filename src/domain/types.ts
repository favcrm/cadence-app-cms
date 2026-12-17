export type PostStatus = "draft" | "scheduled" | "published" | "archived";
export type VisibilityMode = "public" | "private" | "members_only";

export type PostFieldType =
  | "text"
  | "textarea"
  | "richtext"
  | "number"
  | "boolean"
  | "date"
  | "datetime"
  | "select"
  | "multiselect"
  | "url"
  | "email"
  | "image"
  | "file"
  | "gallery"
  | "attachments"
  | "repeater";

export interface McpConnectionSummary {
  id: string;
  name?: string;
  endpoint_url?: string;
  status?: string;
  oauth_scopes?: string[];
  revision?: number;
}

export type ConnectionState =
  | "loading"
  | "connected"
  | "unconnected"
  | "needs_reauth"
  | "ambiguous"
  | "refused";

export interface ConnectionResolution {
  state: ConnectionState;
  connection: McpConnectionSummary | null;
  message?: string;
}

export interface ContentBlock {
  id: string;
  version: number;
  type: string;
  data: Record<string, unknown>;
}

export interface CmsCategoryRef {
  id: string;
  name: string;
  slug: string;
}

export interface CmsTagRef {
  id: string;
  name: string;
  slug?: string;
}

export interface CmsPostSummary {
  id: string;
  type: string;
  title: string;
  slug: string;
  excerpt: string | null;
  featuredImage: string | null;
  status: PostStatus;
  visibility: VisibilityMode;
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: string | null;
  parentId: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string | null;
}

export interface CmsPostDetail extends CmsPostSummary {
  blocks: ContentBlock[];
  meta: Record<string, unknown> | null;
  categories: CmsCategoryRef[];
  tags: CmsTagRef[];
}

export interface CmsCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  postCount?: number;
  createdAt: string;
}

export interface CmsPostType {
  id: string;
  slug: string;
  label: string;
  labelPlural: string;
  icon: string | null;
  isBuiltIn: boolean;
  supportsCategories: boolean;
  supportsFeaturedImage: boolean;
  supportsNesting: boolean;
  supportsExcerpt: boolean;
  supportsBlocks: boolean;
  sortOrder: number;
}

export interface RepeaterChildField {
  key?: string;
  label: string;
  fieldType: PostFieldType;
  required?: boolean;
  options?: Record<string, unknown> | null;
  helpText?: string | null;
  sortOrder?: number;
}

export interface CmsPostTypeField {
  id: string;
  key: string;
  label: string;
  fieldType: PostFieldType;
  required: boolean;
  options: Record<string, unknown> | null;
  fields?: RepeaterChildField[];
  helpText: string | null;
  sortOrder: number;
}

export interface CreatePostInput {
  type: string;
  title: string;
  slug?: string;
  blocks?: ContentBlock[];
  excerpt?: string;
  featuredImage?: string;
  status?: PostStatus;
  visibility?: VisibilityMode;
  categoryIds?: string[];
  tagIds?: string[];
  meta?: Record<string, unknown>;
  seoTitle?: string;
  seoDescription?: string;
  parentId?: string | null;
  sortOrder?: number;
  publishedAt?: string | null;
}

export interface UpdatePostInput {
  postId: string;
  type?: string;
  title?: string;
  slug?: string;
  blocks?: ContentBlock[];
  featuredImage?: string;
  status?: PostStatus;
  visibility?: VisibilityMode;
  excerpt?: string;
  categoryIds?: string[];
  tagIds?: string[];
  meta?: Record<string, unknown>;
  seoTitle?: string;
  seoDescription?: string;
  parentId?: string | null;
  sortOrder?: number;
  publishedAt?: string | null;
}

export interface CreateCategoryInput {
  name: string;
  slug?: string;
  description?: string;
  sortOrder?: number;
}

export interface UpdateCategoryInput {
  categoryId: string;
  name?: string;
  slug?: string;
  description?: string | null;
  sortOrder?: number;
}

export interface CreatePostTypeInput {
  slug?: string;
  label: string;
  labelPlural: string;
  icon?: string | null;
  supportsCategories?: boolean;
  supportsFeaturedImage?: boolean;
  supportsNesting?: boolean;
  supportsExcerpt?: boolean;
  supportsBlocks?: boolean;
  sortOrder?: number;
}

export interface UpdatePostTypeInput {
  postTypeId: string;
  label?: string;
  labelPlural?: string;
  icon?: string | null;
  supportsCategories?: boolean;
  supportsFeaturedImage?: boolean;
  supportsNesting?: boolean;
  supportsExcerpt?: boolean;
  supportsBlocks?: boolean;
  sortOrder?: number;
}

export interface CreatePostTypeFieldInput {
  postTypeId: string;
  label: string;
  fieldType: PostFieldType;
  key?: string;
  required?: boolean;
  helpText?: string;
  options?: Record<string, unknown>;
  fields?: RepeaterChildField[];
  sortOrder?: number;
}

export interface UpdatePostTypeFieldInput {
  fieldId: string;
  label?: string;
  fieldType?: PostFieldType;
  required?: boolean;
  helpText?: string | null;
  options?: Record<string, unknown> | null;
  fields?: RepeaterChildField[] | null;
  sortOrder?: number;
}

export interface WriteOutcome<T> {
  ok: boolean;
  pendingApproval: boolean;
  approvalId: string | null;
  message: string | null;
  data: T;
}
