# ADR — Explicit public delivery for store images

## Context

The Files resource currently stores private upload metadata and supports only authenticated downloads. Products expose an absolute `imageUrl`, so a file uploaded through the admin cannot be used by an independent storefront. Making every upload public would violate the existing storage boundary.

## Decision

Add an `isPublic` flag to `FileAsset`, defaulting to false, and a public read-only route that streams only explicitly published PNG, JPEG and WebP files. The route returns the same 404 for missing, private and unsupported assets. Require `PUBLIC_API_ORIGIN` when the admin creates a public URL. Preserve the authenticated admin download route and use a short public cache lifetime so unpublishing takes effect promptly.

## Consequences

This is an additive database/API change with no data backfill: existing files remain private. Operators must configure the public API origin before copying a public file URL into a product. SVG and other potentially active or unsupported media remain private. Reverting application code does not require a destructive schema rollback.
