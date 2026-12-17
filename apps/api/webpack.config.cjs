const nodeExternals = require("webpack-node-externals");
const { resolve } = require("node:path");

/** @param {import("webpack").Configuration} options */
module.exports = function configureWebpack(options) {
  return {
    ...options,
    resolve: {...options.resolve, extensionAlias: {...options.resolve?.extensionAlias, ".js": [".js", ".ts", ".tsx"]}},
    module: {
      ...options.module,
      rules: [
        ...(options.module?.rules ?? []),
        {
          test: /[\\/]plugins[\\/]plugin-loader\.ts$/,
          // Installed plugins must be resolved by Node, not a build-time Webpack context.
          parser: { createRequire: false },
        },
      ],
    },
    externals: [
      nodeExternals({
        // npm and Yarn hoist dependencies; pnpm keeps app-local links. Both
        // must stay external to avoid bundling optional Nest integration code.
        modulesDir: resolve(__dirname, "node_modules"),
        additionalModuleDirs: [resolve(__dirname, "../../node_modules")],
        allowlist: [/^@openadminjs\//, /^openid-client(?:\/|$)/, /^oauth4webapi(?:\/|$)/, /^jose(?:\/|$)/],
      }),
    ],
  };
};
