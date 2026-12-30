# Lit Query tracking demo

Static GitHub Pages assets for an experimental comparison of the actual Lit adapter before and after snapshot-local property-tracking deduplication.

- [Comparison](https://chughgaurav.github.io/tanstack-lit-query/lit-tracking/)
- [Before](https://chughgaurav.github.io/tanstack-lit-query/lit-tracking/?variant=before)
- [Experimental after](https://chughgaurav.github.io/tanstack-lit-query/lit-tracking/?variant=after)

The baseline is upstream main at d2a72c7d6a811baa3087fd31a904c9621bee7083. The after version is an experimental candidate, not an upstream released fix or an official TanStack demo. All displayed measurements run live in the visitor's browser. The default is 1,000 queries, explicitly labeled a stress workload. Both variants use equal data, options and DOM.

The candidate was tested with 327 Lit tests, including a count regression that fails on the baseline and passes with the candidate, and preserved short-circuit subscriptions across query replacement. The local full PR check was not green because Knip flags standalone demo and generated snapshot files as unused. There is no PR Preview CI bundle-size comparison.

This branch contains only static demo assets. The repository's main branch is not changed by this deployment.

TanStack Query is MIT licensed; see LICENSE. Lit licenses are included in lit-tracking/THIRD-PARTY-LICENSES.txt.
