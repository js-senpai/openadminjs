// The official npm publishing repository is deliberately exact, not a redirect.
export const canonicalNpmRepository = 'git+https://github.com/js-senpai/openadminjs.git';

export function assertCanonicalNpmRepository(pkg, directory) {
  const repository = pkg?.repository;
  if (!repository || typeof repository !== 'object' || Array.isArray(repository) ||
      repository.type !== 'git' || repository.url !== canonicalNpmRepository ||
      repository.directory !== directory) {
    throw Error('Candidate repository metadata mismatch: ' + directory);
  }
}
