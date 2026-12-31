# Notion actions

The exact Notion actions, what each is for, and what to check first. Slugs are from the Composio Notion toolkit.

## Before you start

Notion access depends on sharing. A page or database the integration cannot see returns not-found. If a Notion call says not found, do not assume the page is gone. Ask the owner to share it with the integration.

Some actions need specific integration capabilities (update content, insert content, read comments). If one fails with a permission error, say which capability is missing.

## Find things

| Job | Action | Notes |
| --- | --- | --- |
| Search pages and databases by title | `NOTION_SEARCH_NOTION_PAGE` | Indexing can lag, so a brand-new page may not show. Try `NOTION_FETCH_DATA` to list. |
| Search or list pages and databases | `NOTION_FETCH_DATA` | Use `fetch_type` and `query`. Good for "what do we have". |
| A page's properties (not its body) | `NOTION_RETRIEVE_PAGE` | Owner, status, dates. |
| A page's body as Markdown | `NOTION_GET_PAGE_MARKDOWN` | The fastest way to read a whole page. Use it before you edit. |
| Blocks under a page | `NOTION_FETCH_BLOCK_CONTENTS` (direct children), `NOTION_FETCH_ALL_BLOCK_CONTENTS` (recursive, with `max_depth`) | Use the recursive one only when the structure matters. |
| Comments | `NOTION_FETCH_COMMENTS` | If it fails with a permission error, the integration lacks the read-comments capability. |

## Create and write

| Job | Action | Notes |
| --- | --- | --- |
| New page | `NOTION_CREATE_NOTION_PAGE` | `title` and `parent_id`. Pass `markdown` for the body, or children blocks. Title first, body second. |
| Add content to a page | `NOTION_APPEND_TEXT_BLOCKS` (paragraphs, headings, lists), `NOTION_APPEND_TASK_BLOCKS` (to-dos, toggles, callouts), `NOTION_APPEND_TABLE_BLOCKS`, `NOTION_APPEND_CODE_BLOCKS`, `NOTION_APPEND_MEDIA_BLOCKS` (images, files from URLs) | Up to 100 blocks per call. Text fields are capped at 2,000 characters each. |
| Add many blocks in one go | `NOTION_ADD_MULTIPLE_PAGE_CONTENT` | Use for a full section. |
| Change one block's text | `NOTION_UPDATE_BLOCK` | Keeps the block type. Cannot change the type. |
| Replace a whole page body | `NOTION_REPLACE_PAGE_CONTENT` | Not atomic. Use `dry_run` first, and `create_backup` so nothing is lost. |
| Remove a block or page | `NOTION_DELETE_BLOCK` | Archives it, not a hard delete. Gated. |
| Archive or restore a page | `NOTION_ARCHIVE_NOTION_PAGE` | Restore with `archive: false`. |
| Duplicate a page | `NOTION_DUPLICATE_PAGE` | For a repeatable template, such as a weekly report. |
| Move a page | `NOTION_MOVE_PAGE` | Changes the parent. Check the parent first. |

## Databases

| Job | Action | Notes |
| --- | --- | --- |
| Schema of a database | `NOTION_FETCH_DATABASE`, `NOTION_RETRIEVE_DATABASE_PROPERTY` | Read the schema before you write a row, so property names and types match. |
| Create a database | `NOTION_CREATE_DATABASE` | Parent must be a page. Relation properties need `database_id`. |
| Add a row | `NOTION_INSERT_ROW_DATABASE` | Pass `properties` as the schema defines them. |
| Add a row from a sentence | `NOTION_INSERT_ROW_FROM_NL` | Good for quick capture: "lead, Acme, call Friday". Check the result. |
| Read rows | `NOTION_QUERY_DATABASE`, `NOTION_QUERY_DATABASE_WITH_FILTER`, `NOTION_QUERY_DATA_SOURCE` | Use the filter version for "open tasks due this week". Fetch the schema first so filter types match. |
| Read a row's properties | `NOTION_FETCH_ROW` | Page ID of the row. |
| Views | `NOTION_LIST_VIEWS`, `NOTION_RETRIEVE_VIEW`, `NOTION_CREATE_VIEW` | Read views to match what the owner sees. |

## Comments and people

| Job | Action | Notes |
| --- | --- | --- |
| Leave a comment | `NOTION_CREATE_COMMENT` | Comments on a page or an existing discussion. Use it for a page-level note to a teammate. |
| Who is in the workspace | `NOTION_LIST_USERS`, `NOTION_GET_ABOUT_USER` | Use to assign or mention. |

## Watch out for

- Deprecated: `NOTION_ADD_PAGE_CONTENT`, `NOTION_APPEND_BLOCK_CHILDREN`, `NOTION_GET_ABOUT_ME`. Use the replacements above.
- Read the action's schema (composio search, then schema lookup) before the first write to a database. Property names and types must match exactly.

## More actions (phase 2)

Confirmed on the Composio Notion toolkit page. Check the schema before the first use.

| Job | Action | Notes |
| --- | --- | --- |
| Check the connection | `NOTION_WHO_AM_I` | Confirms which workspace and integration is connected. |
| Update page properties | `NOTION_UPDATE_PAGE` | Change title, status or other properties without touching the body. |
| Replace a page as Markdown | `NOTION_UPDATE_PAGE_MARKDOWN` | Read the page first, then rewrite the section. |
| Upsert a database row | `NOTION_UPSERT_ROW_DATABASE` | Updates the row that matches a key, or adds one. Use it for the pipeline list. |
| Update a database row | `NOTION_UPDATE_ROW_DATABASE` | Change properties on a known row. |
| Read a row's comment | `NOTION_RETRIEVE_COMMENT`, `NOTION_UPDATE_COMMENT` | Read before replying; edit only your own comment. |
| Page metadata | `NOTION_FETCH_BLOCK_METADATA` | Lighter than a full block read when you only need the type and count. |
| Database templates | `NOTION_LIST_DATA_SOURCE_TEMPLATES` | Use the owner's template when creating a recurring page. |
| Views | `NOTION_CREATE_VIEW_QUERY`, `NOTION_GET_VIEW_QUERY_RESULTS`, `NOTION_UPDATE_VIEW` | Read a filtered view's results without rebuilding the filter. |
| Layout | `NOTION_APPEND_LAYOUT_BLOCKS` | Columns and layout blocks for a page the owner wants laid out. |
| File uploads | `NOTION_CREATE_FILE_UPLOAD`, `NOTION_SEND_FILE_UPLOAD`, `NOTION_COMPLETE_FILE_UPLOAD`, `NOTION_RETRIEVE_FILE_UPLOAD`, `NOTION_LIST_FILE_UPLOADS` | The upload runs in three steps: create, send, complete. Do not skip one. |
| Schema changes | `NOTION_UPDATE_SCHEMA_DATABASE` | Ask first. Changing a property breaks every view and formula that uses it. |
| Delete a view | `NOTION_DELETE_VIEW`, `NOTION_DELETE_VIEW_QUERY` | Ask first. |
