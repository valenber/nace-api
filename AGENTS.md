# Agent Instructions

This project uses **bd** (beads) for issue tracking. Run `bd onboard` to get started.

## Quick Reference

```bash
bd ready              # Find available work
bd show <id>          # View issue details
bd update <id> --status in_progress  # Claim work
bd close <id>         # Complete work
bd sync               # Sync with git
```

## Landing the Plane (Session Completion)

**When ending a work session**, you MUST complete ALL steps below. Work is NOT complete until `git push` succeeds.

**MANDATORY WORKFLOW:**

1. **File issues for remaining work** - Create issues for anything that needs follow-up
2. **Run quality gates** (if code changed) - Tests, linters, builds
3. **Update issue status** - Close finished work, update in-progress items
4. **PUSH TO REMOTE** - This is MANDATORY:
   ```bash
   git pull --rebase
   bd sync
   git push
   git status  # MUST show "up to date with origin"
   ```
5. **Clean up** - Clear stashes, prune remote branches
6. **Verify** - All changes committed AND pushed
7. **Hand off** - Provide context for next session

**CRITICAL RULES:**

- Work is NOT complete until `git push` succeeds
- NEVER stop before pushing - that leaves work stranded locally
- NEVER say "ready to push when you are" - YOU must push
- If push fails, resolve and retry until it succeeds

Use 'bd' for task tracking

<!-- bv-agent-instructions-v1 -->

---

## Beads Workflow Integration

This project uses [beads_viewer](https://github.com/Dicklesworthstone/beads_viewer) for issue tracking. Issues are stored in `.beads/` and tracked in git.

### Essential Commands

```bash
# View issues (launches TUI - avoid in automated sessions)
bv

# CLI commands for agents (use these instead)
bd ready              # Show issues ready to work (no blockers)
bd list --status=open # All open issues
bd show <id>          # Full issue details with dependencies
bd create --title="..." --type=task --priority=2
bd update <id> --status=in_progress
bd close <id> --reason="Completed"
bd close <id1> <id2>  # Close multiple issues at once
bd sync               # Commit and push changes
```

### Workflow Pattern

1. **Start**: Run `bd ready` to find actionable work
2. **Claim**: Use `bd update <id> --status=in_progress`
3. **Work**: Implement the task
4. **Complete**: Use `bd close <id>`
5. **Sync**: Always run `bd sync` at session end

### Key Concepts

- **Dependencies**: Issues can block other issues. `bd ready` shows only unblocked work.
- **Priority**: P0=critical, P1=high, P2=medium, P3=low, P4=backlog (use numbers, not words)
- **Types**: task, bug, feature, epic, question, docs
- **Blocking**: `bd dep add <issue> <depends-on>` to add dependencies

### Session Protocol

**Before ending any session, run this checklist:**

```bash
git status              # Check what changed
git add <files>         # Stage code changes
bd sync                 # Commit beads changes
git commit -m "..."     # Commit code
bd sync                 # Commit any new beads changes
git push                # Push to remote
```

### Best Practices

- Check `bd ready` at session start to find available work
- Update status as you work (in_progress → closed)
- Create new issues with `bd create` when you discover tasks
- Use descriptive titles and set appropriate priority/type
- Always `bd sync` before ending session

<!-- end-bv-agent-instructions -->

## Build, Lint, and Test Commands

### Development Commands

```bash
# Development server with file watching
npm run start:dev

# Development server with debugger attached
npm run start:debug

# Production server (runs compiled code)
npm run start:prod

# Standard development server
npm run start
```

### Building

```bash
# Compile TypeScript to JavaScript in dist/ directory
npm run build

# Build for production (excludes test files)
npm run build
```

### Testing

```bash
# Run all unit tests
npm test

# Run tests in watch mode for development
npm run test:watch

# Run tests with coverage report
npm run test:cov

# Run tests with Node debugger attached
npm run test:debug

# Run end-to-end tests
npm run test:e2e

# Run a single test file (example)
npx jest src/user/user.service.spec.ts

# Run a single test file in watch mode
npx jest --watch src/user/user.service.spec.ts

# Run tests matching a pattern
npm test -- --testNamePattern="should create user"

# Run specific e2e test
npx jest --config ./test/jest-e2e.json --testNamePattern="Auth"
```

### Code Quality

```bash
# Run ESLint with auto-fix
npm run lint

# Check for TypeScript errors without emitting files
npm run types

# Format code with Prettier
npm run format

# Check CSS style compliance
npm run stylelint

# Fix CSS style issues
npm run stylelint:fix
```

## Code Style Guidelines

### General TypeScript/JavaScript Style

- Use single quotes for strings (`'use strict'` not `"use strict"`)
- Use trailing commas in multi-line arrays and objects
- Use 2-space indentation (no tabs)
- Prefer explicit types over `any` - use `unknown` instead and handle properly
- Always enable strict null checks
- Use descriptive variable names in camelCase
- Use PascalCase for classes, interfaces, and types
- Use UPPER_CASE for constants

### Import Organization

```typescript
// Group imports in this order:
// 1. External libraries (NestJS, third-party)
// 2. Internal modules
// 3. Relative imports
// 4. Type-only imports with type modifier

import { Injectable, Inject } from '@nestjs/common';
import { User } from './user.entity';
import { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { users } from '../database/schema/index';
import { eq } from 'drizzle-orm';
import * as schema from '../database/schema/index';
import type { User as UserType } from '../database/types';
```

### NestJS Specific Guidelines

- Use NestJS dependency injection with constructor injection
- Decorate all services with `@Injectable()`
- Use DTOs (Data Transfer Objects) for validation with class-validator
- Follow NestJS module structure with clear separation of concerns
- Use guards for authentication/authorization
- Use interceptors for cross-cutting concerns
- Use pipes for validation and transformation

### Error Handling

- Always handle errors appropriately - don't ignore promises
- Use NestJS built-in exception filters when possible
- Create custom exceptions that extend NestJS exceptions when needed
- Log errors with appropriate context for debugging
- Never expose sensitive information in error responses

### Naming Conventions

```typescript
// Files
user.service.ts; // Services end with .service.ts
user.controller.ts; // Controllers end with .controller.ts
user.entity.ts; // Entities end with .entity.ts
user.module.ts; // Modules end with .module.ts

// Classes and Interfaces
UserService; // PascalCase for classes
IUser; // I prefix for interfaces (optional)
CreateUserDto; // DTO suffix for data transfer objects
UserEntity; // Entity suffix for entities

// Variables and Functions
const userService; // camelCase for variables
function getUser(); // camelCase for functions
PRIVATE_CONST; // UPPER_CASE for constants
```

### Database and ORM Patterns

- Use Drizzle ORM for database operations
- Use the repository pattern with services
- Always use parameterized queries to prevent SQL injection
- Use transactions for multi-step operations
- Handle database errors gracefully

### Testing Patterns

```typescript
// Unit tests use Jest with NestJS TestingModule
describe('UserService', () => {
  let service: UserService;

  // Use mocks for dependencies
  const mockDb = {
    // ... mock database methods
  };

  beforeEach(async () => {
    // Setup test module with mocked dependencies
  });

  afterEach(() => {
    // Clear mocks between tests
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
```

### CSS/SASS Style Guidelines

- Use mobile-first approach with min-width media queries
- Use consistent spacing and indentation
- Use semantic class names
- Follow BEM methodology where appropriate

## Project Architecture

### Module Structure

The application follows NestJS modular architecture:

- **AppModule** (src/app.module.ts): Root module
- **Feature modules**: Each feature has its own module (user, auth, classify, etc.)
- **Shared modules**: Reusable components (email, logger, etc.)

### Key Configuration

- Application entry point: src/main.ts (listens on PORT env var or 3000)
- TypeScript config uses nodenext module resolution with ESM interop
- Jest tests are configured with rootDir: "src" and look for \*.spec.ts files
- E2E tests use separate config in test/jest-e2e.json

### Dependencies

- NestJS 11.x with pinned application dependencies
- TypeScript 5.7.x with experimental decorators enabled
- Drizzle ORM for database operations
- Jest for testing

### Rules for AI Agents

- Always install application dependencies with -E flag (pinned versions)
- After making code changes, run typecheck and lint and fix errors
- Don't use explicit 'any' type. Use unknown and handle different outputs.
- When testing with curl, use temporary files in /tmp/ to avoid cluttering the repo
- When styling, always use mobile-first approach (base styles for mobile, min-width media queries for larger screens)
- Always commit changes using proper git commit messages
- Always run `bd sync` after creating or updating issues
