/** Unit tests for the deterministic game engine (pure TypeScript, no React Native). */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  transform: { '^.+\\.tsx?$': ['ts-jest', { tsconfig: { resolveJsonModule: true, esModuleInterop: true, strict: true, module: 'commonjs', target: 'es2020', types: ['jest', 'node'] } }] },
};
