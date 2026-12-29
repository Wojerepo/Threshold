# Save fixtures
One or more real save files per schema version. `tests/saves.test.ts` loads every file here, migrates it and asserts the base survived. **The build fails if any of them stops loading.**
Never edit or delete an existing fixture. When `SCHEMA_VERSION` goes up: add the migration in `packages/shared/src/save.ts`, then add a fixture written by the *previous* release.
Schemas 1 to 4 are pre-release shapes from during development; 5 (dug-out base) is the current one.
