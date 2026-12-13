# Contributing to Open Agentic Trust (AWTI)

Thank you for your interest in contributing to **Open Agentic Trust (`openagentictrust.xyz`)**!

## Governance & Merge Policy

This repository follows a strict **single-maintainer review model**:
- Direct pushes to `main` are restricted.
- All external contributions must be submitted via a **Pull Request (PR)** from a fork targeting `main`.
- Every PR must pass automated CI checks (`npm test` and `npm run build`).
- Every PR requires explicit review and approval from the project maintainer, **Jonnathan Peña (`@jonnathanypg`)**, before merging.

## How to Contribute

1. **Fork** the repository on GitHub.
2. **Create a feature branch** from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
3. **Make your changes** and verify locally:
   ```bash
   npm install
   npm test
   npm run build
   ```
4. **Open a Pull Request** targeting `main` with a clear description of what changed and why.
5. Wait for CI to pass and for `@jonnathanypg` to review and merge.

## License

By contributing, you agree that your contributions will be licensed under the project's [MIT License](./LICENSE).
