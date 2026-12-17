# Plan

1. Reproduce invalid flags through the compiled CLI in empty temporary directories.
2. Validate inputs at the shared generation boundary; normalize single-valued aliased flags at CLI parsing.
3. Rebuild and run the CLI suite, provider checks, typecheck and governance checks. Review unchanged defaults and ensure no generated template drift is included.
