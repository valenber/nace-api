# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a NestJS API application currently implementing Passport authentication. The project uses TypeScript with strict null checks and modern Node.js module resolution (nodenext).

## Commands

### Development

```bash
npm run start:dev     # Run in watch mode
npm run start:debug   # Run with debugger attached
npm run start         # Standard start
npm run start:prod    # Production mode (runs compiled dist/main)
```

### Building

```bash
npm run build         # Compile TypeScript to dist/
```

### Testing

```bash
npm test              # Run all unit tests
npm run test:watch    # Run tests in watch mode
npm run test:cov      # Run tests with coverage report
npm run test:debug    # Run tests with Node debugger
npm run test:e2e      # Run end-to-end tests
```

### Code Quality

```bash
npm run lint          # Run ESLint with auto-fix
npm run types         # Run typecheck
npm run format        # Format code with Prettier
```

## Architecture

### Module Structure

The application follows NestJS modular architecture:

- **AppModule** (src/app.module.ts): Root module that imports AuthModule and UserModule
- **AuthModule** (src/auth/): Authentication logic using Passport (currently in development on passport-auth branch)
- **UserModule** (src/user/): User management services

### Key Configuration

- Application entry point: src/main.ts (listens on PORT env var or 3000)
- TypeScript config uses nodenext module resolution with ESM interop
- Jest tests are configured with rootDir: "src" and look for \*.spec.ts files
- E2E tests use separate config in test/jest-e2e.json

### Dependencies

- NestJS 11.x with pinned application dependencies
- Passport (passport-local) for authentication strategy
- TypeScript 5.7.x with experimental decorators enabled

### Rules

- Always install application dependencies with -E flag, we want them to be pinned
  to a specific version. Dev dependencies don't need to be pinned.

- Always use context7 when I need code generation, setup or configuration steps, or library/API documentation. This means you should automatically use the Context7 MCP tools to resolve library id and get library docs without me having to explicitly ask.

- After making code changes, run typecheck and lint and fix errors

- Don't use explicit 'any' type. Use unknown and handle different outputs.

- When testing with curl, use temporary files in /tmp/ to avoid cluttering the
  repo

- When styling, always use mobile-first approach (base styles for mobile,
  min-width media queries for larger screens)

