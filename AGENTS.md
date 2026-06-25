# Repository Guidelines

## Project Goals

- Subscription Tracker is a personal-use utility for tracking recurring subscription payments.
- Target platforms are desktop and Android. Do not optimize for public multi-user SaaS, enterprise auth, or broad app-store hardening unless asked.
- The app should let the same user share subscription data across desktop and Android.
- MongoDB is the shared database. SQLite is no longer part of the intended architecture.
- The MongoDB database is always `subscription_tracker`; the collection is always `subscriptions`.
- Because this is personal-use software, it is acceptable for the app to prompt for a MongoDB URI during startup instead of requiring a bundled backend service.
- Do not hard-code or commit real MongoDB credentials. Use local environment values, ignored config, or an in-app startup prompt/storage flow.

## Current Architecture

- Frontend: React 19, Vite, MUI, Recharts, date-fns.
- Shell: Tauri 2.
- Backend boundary: React calls Rust through Tauri IPC commands.
- Database ownership: Rust handles all MongoDB operations. React must not import MongoDB clients or talk to the database directly.
- Current IPC commands include getting dashboard data, listing, creating, and deleting subscriptions.
- Timeframe selections such as value/unit for spent, due, and usage views are passed as IPC args. React must not recompute dashboard totals, payment occurrences, or usage series locally.
- Date logic and subscription calculations live in Rust, including recurring billing cycles, cancellation/end-date inclusion rules, dashboard totals, upcoming payments, and usage chart buckets.
- MongoDB configuration is loaded from `MONGODB_URI` for development or from the app's persisted local config after the first-launch URI prompt. Database and collection names are fixed.
- Subscription documents store `price` as MongoDB `Decimal128`, `startDate` as a datetime, and optional `endDate` as a datetime. Frontend date inputs use `DD/MM/YY`; Rust converts to and from BSON datetimes.
- Money values crossing IPC are serialized as strings. Rust should use decimal arithmetic for prices, totals, payments, and usage buckets; React may convert those strings to numbers only for display-only chart coordinates.
- `endDate` represents the cancellation date. Subscription payment calculations must not include generated payments after `endDate`.
- If no MongoDB URI is configured, prompt the user during startup and persist it locally for personal use.

## React

- This app uses React 19 with the React Compiler assumptions in mind.
- Do not add `React.memo`, `useMemo`, or `useCallback` as default performance boilerplate.
- Let the compiler handle routine render optimization.
- Only add manual memoization when it is needed for semantics or an external API contract, or when profiling shows a concrete performance issue.
- Keep component state local and simple before reaching for optimization helpers.
- When component state has several related fields or transition rules, use `useReducer` instead of many separate `useState` calls.
- Define component props as named `type` aliases instead of inline object types in function signatures.
- Store empty input values as `null` in React state. Convert `null` to `""` only at the controlled input render boundary when required by React/MUI.
- If a custom hook is used by only one component, keep that hook in the same file as the component.
- For custom data hooks that expose `data` and `isLoading`, use React Suspense for loading and show a skeleton fallback instead of rendering spinner branches from `isLoading`.
- Prefer official MUI component libraries, such as MUI X, over handrolled UI controls when they satisfy the product need and fit the existing MUI theme.

## Formatting

- After any JavaScript, TypeScript, JSON, Markdown, or other Prettier-supported file change, run Prettier before finishing the task.
- After any Rust file change, run `cargo fmt` before finishing the task.
