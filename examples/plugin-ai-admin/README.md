# Plugin + AI Admin Example

This example contains two independent features: a server plugin with SEO and admin UI registrations, and configuration for the read-only workspace assistant. The plugin does not provide AI access or need an AI key.

## Install the example plugin

1. Create a project with `npx openadminjs create my-app`, then install its dependencies. Run the following steps from the project root.
2. Copy `src/plugins/welcome-ai.plugin.ts` from this example to `apps/api/local-plugins/welcome-ai/src/welcome-ai.plugin.ts`. Create `apps/api/local-plugins/welcome-ai/package.json`:

   ```json
   {
     "name": "@acme/openadmin-welcome-ai",
     "version": "0.1.0",
     "private": true,
     "type": "commonjs",
     "main": "dist/welcome-ai.plugin.js"
   }
   ```

3. Compile and install the local package. For a pnpm project:

   ```sh
   pnpm --dir apps/api exec tsc --noCheck --module NodeNext --moduleResolution NodeNext --target ES2022 --outDir local-plugins/welcome-ai/dist local-plugins/welcome-ai/src/welcome-ai.plugin.ts
   pnpm --dir apps/api add ./local-plugins/welcome-ai
   ```

   If using npm or Yarn, use its workspace equivalent to compile and install the same package as an API dependency. Keep the emitted module with the package when deploying it.

4. Add the matching entry from `pluginManifestEntryExample` in `src/index.ts` to `apps/api/plugins.manifest.json`. Restart the API and confirm the startup log reports `Loaded plugin com.example.welcome-ai`. A file placed under `src/plugins` alone is not loaded by name.

The entry explicitly uses `trusted` mode. The plugin executes in the API process with its privileges. The listed capabilities govern only the registration APIs; they do not isolate the module. Use only code you trust. `sandboxed` is not implemented and enabled entries in that mode are rejected.

## Enable the optional read-only assistant

Copy the variables from `aiEnvExample` into the API process environment (for example, `apps/api/.env` for local development), replace the `OPENAI_API_KEY` placeholder with your server-side secret, and restart. Keep the secret out of source control and the browser. Skip this step to leave the assistant disabled or use a separately configured compatible or local provider.
