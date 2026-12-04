# WebMemory — REST API Documentation

Base URL: `http://localhost:4000/api`

All endpoints except `/api/health`, `/api/auth/register`, and `/api/auth/login` require an `Authorization: Bearer <JWT>` header.

Every query is strictly scoped to the authenticated user.

---

## Health

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service status check |

## Authentication

| Method | Path | Body | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | `{ name, email, password }` | Create account (bcrypt hash + starter collection) |
| `POST` | `/api/auth/login` | `{ email, password }` | Authenticate and receive JWT |
| `POST` | `/api/auth/logout` | — | Logout acknowledgement |
| `GET` | `/api/auth/me` | — | Get current authenticated user |
| `PUT` | `/api/auth/profile` | `{ name?, bio?, avatarColor? }` | Update profile |
| `PUT` | `/api/auth/password` | `{ currentPassword, newPassword }` | Change password |

## Dashboard

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/dashboard` | Live KPIs, 8-week activity, category breakdown, recently saved, continue exploring, most visited, most relevant, recently updated, and collections |

## Resources

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/resources` | Paginated list with filters: `q`, `category`, `type`, `collectionId`, `tag`, `domain`, `archived`, `sort`, `page`, `limit` |
| `GET` | `/api/resources/meta/facets` | Available categories, domains, and tags with counts |
| `POST` | `/api/resources/metadata` | Safe SSRF-guarded metadata extraction for `{ url }` |
| `GET` | `/api/resources/:id` | Resource detail + linked notes + manual relationships + rule-based related suggestions |
| `POST` | `/api/resources` | Save a new resource (validates URL & blocks duplicates per normalized URL) |
| `PUT` | `/api/resources/:id` | Update resource fields, tags, notes, highlights, takeaways, or archive state |
| `POST` | `/api/resources/:id/visit` | Increment visit count and update `lastVisitedAt` |
| `DELETE` | `/api/resources/:id` | Permanently delete resource and FTS5 index entry |

## Collections

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/collections` | List all collections with resource counts and preview favicons |
| `GET` | `/api/collections/:id` | Collection detail with all resources |
| `POST` | `/api/collections` | Create collection `{ name, description, icon, color }` |
| `PUT` | `/api/collections/:id` | Rename or customize collection |
| `DELETE` | `/api/collections/:id` | Delete collection (keeps resources intact) |
| `POST` | `/api/collections/:id/resources` | Add `{ resourceId }` to collection |
| `DELETE` | `/api/collections/:id/resources/:resourceId` | Remove resource from collection |

## Tags

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/tags` | List user tags with resource counts |
| `POST` | `/api/tags` | Create or update tag `{ name, color }` |
| `DELETE` | `/api/tags/:id` | Delete tag |

## Notes

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/notes` | List notes (`scope=all|standalone|linked`, `q`, `resourceId`) |
| `GET` | `/api/notes/:id` | Single note with linked notes |
| `POST` | `/api/notes` | Create standalone or resource-linked note |
| `PUT` | `/api/notes/:id` | Update note & sync FTS5 index |
| `DELETE` | `/api/notes/:id` | Delete note |
| `POST` | `/api/notes/:id/links` | Link two notes `{ targetNoteId, label }` |
| `DELETE` | `/api/notes/links/:linkId` | Remove note-to-note link |

## Visual Memory Map (Graph)

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/graph` | Cluster-positioned nodes and edges (`manual`, `tag`, `collection`, `domain`, `category`). Supports `q`, `category`, `collectionId`, `tag`, `dateFrom`, `dateTo`, `edgeTypes`, `includeAuto`. |
| `POST` | `/api/graph/relationships` | Create/update manual relationship `{ sourceResourceId, targetResourceId, relationshipType, note }` |
| `DELETE` | `/api/graph/relationships/:id` | Delete manual relationship |

## Search (SQLite FTS5)

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/search` | BM25-ranked full-text search across resources, notes, and collections (`q`, `category`, `domain`, `tag`, `dateFrom`, `dateTo`, `saveHistory`) |
| `GET` | `/api/search/suggestions` | Recent searches, top tags, categories, and frequent domains |
| `DELETE` | `/api/search/history` | Clear recent search history |

## Rediscover

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/rediscover` | Rule-based rediscovery: spotlight, forgotten saves, research saves, related cluster, old notes, and collection view (`collectionId`) |
| `GET` | `/api/rediscover/random` | Fetch another random saved resource (`exclude`) |

## Analytics & Activity Timeline

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/analytics` | Weekly/monthly saves, top domains, top tags, category/type/collection distribution, 14-day activity timeline |
| `GET` | `/api/activities` | Chronological activity log (`type`, `dateFrom`, `dateTo`, `limit`) |

## Import & Export

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/io/import/bookmarks` | Import Chrome/Edge/Firefox HTML bookmarks `{ html }` |
| `POST` | `/api/io/import/csv` | Import CSV rows `{ csv }` |
| `GET` | `/api/io/export/csv` | Download resources as CSV (formula-injection safe) |
| `GET` | `/api/io/export/markdown` | Download notes & resource takeaways as Markdown |
| `GET` | `/api/io/export/json` | Download complete JSON backup |
