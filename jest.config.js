/** @type {import('jest').Config} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  moduleNameMapper: {
    // Obsidianモジュールをモックに差し替える
    "^obsidian$": "<rootDir>/__mocks__/obsidian.ts",
    "^electron$": "<rootDir>/__mocks__/electron.ts",
  },
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        tsconfig: {
          module: "CommonJS",
          moduleResolution: "node",
          esModuleInterop: true,
        },
      },
    ],
  },
};
