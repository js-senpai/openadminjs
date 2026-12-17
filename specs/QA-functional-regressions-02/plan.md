# Plan

Use explicit numeric field metadata throughout the API and admin serializer, publish only explicitly projected blog content, and verify the selected local archive from an independent npm consumer. Leave existing project database records untouched.

Follow-up: preserve the public list's array response but bound its page size and
omit full bodies; introduce a compact sitemap view without reserving a post slug.
Use offset paging with deterministic ordering and a documented ceiling. Keep
integer metadata opt-in, with signed Int bounds emitted only by the generator.
