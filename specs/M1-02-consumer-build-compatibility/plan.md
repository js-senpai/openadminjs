# Plan
1. Reproduce hoisted externals failure using actual installed root-only dependency.
2. Scope the fix to webpack module discovery, retain allowlist.
3. Verify fresh consumer profiles and audit without bypasses. Test optional npm peer as an isolated hypothesis.
4. Record exact CI evidence and roll back the scoped change if regression persists.
