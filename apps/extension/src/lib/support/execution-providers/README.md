# Execution Providers

`definitions.ts` is the canonical provider fact source. Add or change provider
identity, kind, capabilities, default host, default config, config schema, and
settings presentation there first.

`catalog.ts` only binds those definitions to runtime implementations. Adding a
builtin provider should require one definition entry and one adapter binding in
the catalog; translation and AI registries are compatibility projections over
the execution provider registry.
