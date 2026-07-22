# Backend integration tests

The suite exercises the quiz-attempt HTTP endpoints against a real MySQL database. It does not mock controllers or the database driver.

Run from the repository root:

```bash
npm run test:backend
```

Or run from `server`:

```bash
npm run test:integration
```

The runner reads MySQL connection credentials from `TEST_DB_*` variables, creates the database before the suite, and drops it afterward. `TEST_DB_NAME` must end with `_test` and must differ from `DB_NAME`; otherwise the runner stops before executing any destructive statement.

Each test creates its own teacher, student, quiz, questions, options, participant, and authenticated session. The fixture is deleted after that test even when an assertion fails.
