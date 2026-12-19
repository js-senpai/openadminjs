# Trusted plugin registration

Plugins execute in the API process with its privileges. Manifest capabilities control registration and provide no isolation from filesystem, network, imports or Prisma. Install and review trusted code during deployment. The admin UI cannot install packages. Sandboxed activation is unsupported.

Install a custom plugin as an API dependency and reference its package name in `apps/api/plugins.manifest.json`. The production API resolves it through Node. See the [Plugin + AI example](../examples/plugin-ai-admin/README.md) and [manifest example](../apps/api/plugins.manifest.example.json).

## Registration and lifecycle

Use `OpenAdminPlugin` from `@openadminjs/plugin-sdk` and `registerSurface` for API routes and hooks, media transforms, SEO, jobs, admin UI and payment adapters. Resource hooks can also be registered per resource. Declare the matching capabilities in the manifest. IDs must be unique, including disabled entries. The ID `core` is reserved.

Registration and onStart form a staging window. Registrations become visible only after both succeed. External side effects cannot be rolled back. Registration functions close after success or failure. Removing a plugin detaches its registrations and does not call onShutdown or cancel in-flight work. Restart the API to release external resources. Resource hook replacement retains earlier entries and restores them when the replacing plugin is removed.

Resource hooks run inside the resource transaction. Keep external I/O out of these hooks and use a durable job intent for delivery. API beforeRequest hooks are awaited and can reject a request. afterRequest hooks are awaited after the handler, and failures are logged without changing the response.

## API routes and jobs

Register routes with a method, relative path, handler and optional permission. For example, a GET route `/items/:id` for plugin `com.vendor.billing` is available at `/plugins/runtime/com.vendor.billing/items/123`. Requests require an active admin session and the route permission, defaulting to `plugins.execute`. The handler receives body, query, path parameters, user and Prisma. Overlapping routes and repeated parameter names are rejected. Path segments support letters, digits, underscores and hyphens.

The manifest's optional `policy.allowedRoutes` lists exact registered relative patterns. A route outside the list rejects plugin activation. Route handlers must enforce any resource, owner and field restrictions for the operations they perform. Direct Prisma access has no automatic resource authorization.

With Redis configured, POST `/plugins/jobs/<plugin>/<name>` with a UUID v4 `requestId` and optional JSON `data`. Dispatch requires `jobs.dispatch` and the handler permission, defaulting to `plugins.execute`. Permissions are checked again when the worker starts. Reuse the same request ID and data for a retry. The payload limit is 16 KiB. Jobs are persisted in JobLog and relayed to BullMQ with up to three attempts. Handlers must tolerate repeated delivery. A job left in `plugin.processing` after a crash requires operator reconciliation before any manual replay. Failed jobs also require review.

The optional `policy.maxJobRuntimeMs` sets a wait deadline of up to one hour. On expiry the worker signals the handler's `signal`, records `plugin.review` and stops automatic retries. In-process code can ignore cancellation or block the event loop, so this setting cannot terminate a running handler. Reconcile possible side effects before replay.

Review existing manifests before upgrading. Route allowlists are now enforced, and runtime deadlines above 3,600,000 milliseconds must be reduced to a supported value or removed.

The bundled webhook bridge requires HTTPS, Redis, a resource allowlist and a signing secret of at least 32 characters in the environment variable named by `secretEnv`. It queues resource IDs and actor IDs with the resource transaction. The receiver must verify the hex HMAC-SHA256 of the timestamp, a period and the exact request body using `x-openadminjs-timestamp` and `x-openadminjs-signature`. Check timestamp freshness and deduplicate `x-openadminjs-event-id`. Redirects are rejected. Configure the destination and secret through deployment controls.

## SEO, media and admin UI

SEO hooks contribute title, description and relative canonical paths to published post metadata and relative sitemap paths to published posts. Invalid paths and hook failures fall back to the default. Keep these hooks fast and free of external I/O.

The bundled image optimizer converts supported JPEG, PNG and WebP uploads to WebP. It limits input pixels and output size, applies orientation and uses a processing timeout. Multi-page images and other MIME types pass through unchanged.

Admin UI declarations are data rendered by the built-in admin. A menu can link to `/plugins/extensions/<page-id>`. Pages list actions belonging to the same plugin. An action specifies its runtime path in the top-level `route` property, beginning with `/` (for example, `{ kind: "action", id: "status", title: "Status", route: "/status", config: { method: "GET" } }`). The runtime path is served under `/plugins/runtime/<plugin-id>`; an optional HTTP method belongs in `config.method`. Non-GET actions open a JSON form. An action with a missing or invalid top-level route is shown as unavailable in the admin. Widgets display their title and optional `config.description` on the dashboard. Extension IDs are globally unique. Each declaration can specify a permission and defaults to `plugins.execute`. The target API route independently checks its permission. Grant new permissions to existing roles explicitly after reviewing the intended access.
