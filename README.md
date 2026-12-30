# Lit Query tracking lab

Experimental before/after comparison using two actual Lit adapters. This is a contributor demo, not an official TanStack demo or a released fix.

[Open in StackBlitz](https://stackblitz.com/github/chughgaurav/tanstack-lit-query/tree/lit-tracking-demo?file=README.md)

StackBlitz installs the pinned dependencies, builds the source in production mode, and starts the preview. **1,000 queries** is the default. Use the links above the controls to switch between comparison, before only, and experimental after only.

## Run or edit

```sh
npm ci
npm start
```

Open port 3000. After editing source, stop the preview with Ctrl+C and run `npm start` again to rebuild. The preview intentionally serves the minified production build for timing measurements.

## Inspect the change

- `src/before/`: untouched Lit source from TanStack/query commit `d2a72c7d6a811baa3087fd31a904c9621bee7083`.
- `src/after/`: the same source with one candidate change in `createQueriesController.ts`, inside `trackResult`. A Set synchronizes each accessed property across observers once per result snapshot.
- `src/query-core/`: unchanged core source from the same upstream commit, shared by both variants.
- `main.js`: identical workloads, independent caches, DOM rendering, timing, and separate call-count verification.

No workspace dependencies, backend, GitHub Actions, or external data API are needed. Source snapshots retain the upstream MIT license in `LICENSE`; Lit and @lit/context are BSD-3-Clause dependencies.

## Measure

Click **Run comparison**. The page measures property reads and Lit updates with 5 warmups and 15 samples. Count instrumentation runs separately from timings. At 1,000 queries, expected first-pass trackProp counts are 1,001,000 before and 2,000 after; repeated-snapshot counts are 1,001,000 before and 1,000 after. The page checks actual counts against these expectations.

Use **Rerender once**, **Update last query**, and **Save results** to inspect behavior and download raw results. All timings come from the current browser. Close busy tabs and open the preview in its own tab for measurements; browser load and the StackBlitz editor can affect timings. This demo is not a CI performance score.

The before, after, and comparison views use `/?variant=before`, `/?variant=after`, and `/` respectively.
