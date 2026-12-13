// Reuse successful artifacts from the exact checked-out main commit, never historical substitutes.
export function assertRegistryReferenceRun(run, { repository, sha, id }) {
  if (typeof repository !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(repository) ||
      typeof sha !== 'string' || !/^[a-f0-9]{40}$/.test(sha) ||
      typeof id !== 'string' || !/^[1-9][0-9]*$/.test(id)) throw Error('Invalid reference identity');
  if (!run || !Number.isSafeInteger(run.id) || String(run.id) !== id ||
      run.repository?.full_name !== repository || run.head_repository?.full_name !== repository ||
      run.head_sha !== sha || run.head_branch !== 'main' ||
      run.status !== 'completed' || run.conclusion !== 'success' ||
      !['push', 'workflow_dispatch'].includes(run.event) ||
      !['.github/workflows/ci.yml', '.github/workflows/publish-runtime.yml', '.github/workflows/publish-cli.yml'].includes(run.path)) {
    throw Error('Reference run is not a successful release validation of the exact main commit');
  }
}
