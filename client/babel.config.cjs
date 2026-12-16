/**
 * @typedef {Object} BabelTypes
 * @property {(properties: Array<unknown>) => unknown} objectExpression
 * @property {(key: unknown, value: unknown) => unknown} objectProperty
 * @property {(name: string) => unknown} identifier
 * @property {(object: unknown, property: unknown) => unknown} memberExpression
 */

/**
 * @typedef {Object} MetaPropertyNode
 * @property {{ name: string }} meta
 * @property {{ name: string }} property
 */

/**
 * @typedef {Object} MetaPropertyPath
 * @property {MetaPropertyNode} node
 * @property {(replacement: unknown) => void} replaceWith
 */

/**
 * @typedef {Object} BabelPluginResult
 * @property {{ MetaProperty: (path: MetaPropertyPath) => void }} visitor
 */

/**
 * Transform `import.meta.env` to `process.env` in Babel/Jest test runs.
 * @param {{ types: BabelTypes }} api
 * @returns {BabelPluginResult}
 */
function transformImportMeta({ types: t }) {
  return {
    visitor: {
      /** @param {MetaPropertyPath} path */
      MetaProperty(path) {
        if (path.node.meta.name === 'import' && path.node.property.name === 'meta') {
          path.replaceWith(
            t.objectExpression([
              t.objectProperty(
                t.identifier('env'),
                t.memberExpression(t.identifier('process'), t.identifier('env'))
              ),
            ])
          );
        }
      },
    },
  };
}

module.exports = {
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' } }],
    ['@babel/preset-react', { runtime: 'automatic' }],
  ],
  plugins: [transformImportMeta],
};
