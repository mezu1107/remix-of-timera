# Security fix roadmap

- [x] Review the selected findings and every affected catalog, order, and lead access path.
- [x] Enable order row protection and restrict public catalog reads to active records.
- [x] Replace broad cart-lead writes and guest order reads with validated, narrowly scoped database functions.
- [x] Verify public storefront routes, order lookup, build, and updated finding statuses.

## Newly selected security findings

- [ ] Replace email-only guest order lookup with a private verification token and mask contact details.
- [ ] Keep guest AI chat open with an enforced conversation limit and abuse protection.
- [ ] Remove the stale module-script reference and verify the affected storefront flows.
- [x] Restrict product creation and updates to supported product fields.
- [x] Escape FAQ content before embedding it in structured data.
- [x] Remove self-service administrator bootstrapping and restrict purchase-record writes.
- [x] Verify the fixed changes, database privileges, successful build, and selected finding statuses.