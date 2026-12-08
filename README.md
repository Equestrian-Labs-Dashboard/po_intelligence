# P.O. Intelligence · Corro + Cavali

Independent, public dashboard for reviewing purchase orders against Shopify sales history and warehouse inventory. It has no login, user registry, or per-store permissions. Anyone who can open the Cloudflare Pages URL can see the deployed reports and data files.

## Publish through the web interfaces

Use the upload package linked in the handoff, extract it in File Explorer, and upload its contents to the **root** of a new GitHub repository using **Add file → Upload files**. The `.github` folder must stay at repository root so Actions can find the schedule. A public GitHub repository is suitable only for design review with demo figures and empty P.O. templates.

Before the first Shopify extraction, make the GitHub repository **private** and add the four Shopify values as GitHub Actions secrets. The Cloudflare Pages website remains public even when its source repository is private. Follow [CONFIGURACION-INTERFAZ-WEB.md](CONFIGURACION-INTERFAZ-WEB.md) for setup. Never add tokens to repository files.

The scheduled extraction is Tuesdays at 11:00 Bolivia time, beginning December 15, 2026. It runs only when the repository is private and writes sales, inventory, and P.O. files to the repo; Cloudflare Pages deploys those files to a public website. **Assume all deployed business data can be read by anyone.** Keep the repository private to protect its source, Action secrets, and Git history; that does not make the deployed site private.

## P.O. files

Edit these files in GitHub to add or update P.O. lines:

- `data/purchase-orders/corro.csv`
- `data/purchase-orders/cavali.csv`

Keep one row per SKU and preserve the header. Required columns are `store,po_id,ordered_at,vendor,sku,quantity`; dates use `YYYY-MM-DD` and quantity must be a positive whole number. Other columns are `product,variant,color,size,status`.

The review compares P.O. lines by store, vendor, SKU and variant. Shopify’s product vendor should match the vendor text in the P.O. for sales history to line up. BILL email automation and external market research remain future integrations; this release does not send email or change orders.
