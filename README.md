# P.O. Intelligence · Corro + Cavali

Independent dashboard for reviewing purchase orders against Shopify sales history and warehouse inventory. It includes Google sign-in, a Google Sheets user registry, branch-level permissions, an access log, and a weekly Shopify export.

## Publish through the web interfaces

Use the small upload package linked in the handoff, extract it in File Explorer, and upload its contents to the **root** of a new GitHub repository using **Add file → Upload files**. The `.github` folder must stay at repository root so Actions can find the schedule. Start with a public repository for design review; it contains only demo figures and empty P.O. templates.

After review, make the repository private, configure Cloudflare Pages and Google user access, then add Shopify credentials as GitHub Actions secrets. Follow [CONFIGURACION-INTERFAZ-WEB.md](CONFIGURACION-INTERFAZ-WEB.md) for the exact screen-by-screen setup. Do not add tokens to repository files.

The scheduled extraction is Tuesdays at 11:00 Bolivia time, beginning December 15, 2026. It runs only when the repository is private and writes per-store sales and inventory files into the private repo; Cloudflare Pages redeploys from Git integration. **Keep the repository private after the first real sync** because its Git history will contain the business exports. Data routes require a valid Google session, the `po_intelligence` report permission, and access to the requested store.

## P.O. files

Edit these files in GitHub to add or update P.O. lines:

- `data/purchase-orders/corro.csv`
- `data/purchase-orders/cavali.csv`

Keep one row per SKU and preserve the header. Required columns are `store,po_id,ordered_at,vendor,sku,quantity`; dates use `YYYY-MM-DD` and quantity must be a positive whole number. Other columns are `product,variant,color,size,status`.

The review compares P.O. lines by store, vendor, SKU and variant. Shopify’s product vendor should match the vendor text in the P.O. for sales history to line up. BILL email automation and external market research remain future integrations; this release does not send email or change orders.
