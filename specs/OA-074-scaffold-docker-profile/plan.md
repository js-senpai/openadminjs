# Plan

1. Confirm which generated profiles receive the repository reference and what
   the first frozen dependency-install step needs.
2. Gate the built-in deployment files by the supported profile and document the
   dependency lock and database requirements at the point of use.
3. Preserve custom templates, secret exclusions, and canonical repository
   container configuration. Verify the profile matrix and container-pin checks.
