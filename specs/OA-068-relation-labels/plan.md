# Plan
Resolve distinct IDs for the displayed fields via one bounded batch per target and display field. Reuse existing authorization and same-origin proxy. Keep the resolved labels local to the current rendered result; discard old requests on navigation. Raw CRUD payloads and database schemas are unchanged. Roll back the API and admin together by reverting the change.
