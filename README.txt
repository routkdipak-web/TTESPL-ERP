TTESPL ERP - modular build (v31)
Upload the WHOLE folder (index.html + css/ + js/ + live-sync.js + master-data.js) keeping the structure.
Load order is defined in index.html. Do not reorder the js files.
After every deploy bump the ?v=31 number in index.html so phones fetch the new files.

v31 changes
- AI: models centralised in js/00-ai-models.js (3.5 Flash-Lite / 3.8 Flash / 3.1 Pro / 4 Argon). Old gemini-2.5/2.0 IDs auto-map.
- No API key in code. Admin: AI Settings -> Set device key, or deploy functions/ (gateway) and paste its URL.
- Login: PBKDF2-hashed password/PIN, 5-try lockout, Admin cannot be self-registered, session holds no secrets.
- Lucide pinned to 0.525.0. Master data cleaned. CSS deduplicated, print-only css/02 removed.
- Liquid Water Glass: css/08-liquid-glass.css + js/13-liquid-glass.js. Demo: liquid-glass-demo.html
- firestore.rules.example = template for real server-side protection.
Decorative animations are off by default: document.documentElement.classList.add('tt-fancy')

v31.1
- Settings is now iPhone-style: categories list -> sub-pages, back button, search, profile card (css/09-settings-ios.css, js/07).
- Duplicate review: Admin can now Merge duplicate STOCK items and CUSTOMERS (pick kept record, choose each value, reason required).
  Every merge is logged first and can be undone from "Merge log". Settings -> Data cleanup opens it.

v31.2 - Liquid Water Glass on the whole app (css/08 section 6 + js/13)
- Water-light background, glass header/cards/tiles/buttons/fields/sheets/toasts, accent-aware.
- Sliding liquid indicator on the app's own tabs (.sub-tabs, .tt23-tabs, .ttx-tabs); no app code changed.
- Blur only on big surfaces; list rows use cheap gradient glass. Aurora animates only on desktop.
- Fix: login-guard functions renamed (ttLoginGuard*) - they clashed with the app-lock PIN function.

v31.3
- Settings: every page now opens in the same fixed-size sheet (no small/medium/big pages).
- Day theme: profile menu and sheets use dark letters on light glass (white-text safety net added).

v31.4
- Find photo fixed: private shop codes (CAT-/VST-/MFD-/MFC-/MNL-xxxx) and sizes (10L, 500ml) are no longer treated as model numbers;
  brand is read from the category (Mafra, Maniac, Maxshine, Vista); score works for products without a model number;
  2-pass search (default model, then Pro with a looser prompt). With the gateway deployed, product pages are read server-side
  (og:image) so real photos are found even when the AI gives no direct image link.
- functions/index.js is now ONE function "api" with routes /ai and /og-image. Gateway URL = the function URL (no /ai at the end).
- Settings > Data cleanup > "Sync master catalog to cloud": adds missing master items/customers to the live cloud, never overwrites.
- The old "Load master catalog" action (replaces ALL stock) now shows a clear warning.

v32 - Liquid Motion (css/10-liquid-motion.css + js/13-liquid-glass.js)
- Tab open: direction-aware liquid slide, staggered cards, glass veil + water ring from the tapped tab. switchTab is only wrapped (same result, same timing).
- Bottom nav: readable in day theme (dark labels on frosted glass), liquid blob that stretches between tabs, spring icons, tap ripple.
- Quick-action FAB: glass orb with breathing + squish, droplet menu that springs out and folds back, blurred scrim.
- Glass effects mode (Settings > Look & Feel): Auto / Full / Lite. Auto switches to Lite by itself on slow phones.

v33
- Pop-ups (orders, leads, service, every sheet): the whole page behind is blurred (22px) and the card is opaque glass, so page text can no longer be read through it.
  (A card inside a blurred overlay cannot blur by itself, so the overlay carries the blur.)
- Pop-up contents settle in one by one when it opens.
- Profile menu: melts out of the avatar, every line springs in one after another, folds back on close, soft blurred scrim behind it.

v34
- Ledger: search bar at the top (customer, invoice no., phone, amount, date; several words work together). Filters the cards already drawn,
  nothing in the ledger code/data changes. Typing while "Due only"/"Paid only" is on searches the whole ledger.
- Quick-action orb: your TTESPL logo (swoosh + TTESPL) in the centre; full company name ring spins FAST while the menu is open and slows down gently after closing.
- assets/ttespl-logo.png (full logo) and assets/ttespl-logo-mark.png (the version used in the orb, no tagline).

v35
- Office Hub pages (Tasks, Follow-ups, Purchase, Attendance, Duplicate review...) always open at the same fixed size; content scrolls inside (css/11-v35-fixes.css).
- Profile menu: page behind is blurred and untouchable; tapping outside just closes the menu.
- Home tiles are tappable: Today's Cash & Received -> today's ledger, Pending Dues -> all due bills, Service Schedules -> Services, Stock -> Stock.
- Bulk Ledger Import (js/08): manual entry grid with Add row / +5 rows / Copy last row, Paste from Excel, CSV import + template, validation and duplicate check before save.
- New Order: after choosing a customer, their latest 3 orders (id, date, amount, status, due) show below, with a warning if the last one was within 7 days (js/15-v35-fixes.js).
- No existing function, formula or data was changed.

v36
- Drop-down lists (customer, product, machine, part, quotation items) are now fully solid, always on top of the fields/cards below, and always open right under their own input
  (or above it when there is no room). Fixes letters showing through each other and the list opening in the wrong place inside glass pop-ups.
  css/12-v36-dropdown.css + js/16-v36-dropdown.js (layout only, no data/function/formula changed).

v37 - GST lookup like Tally (js/08, functions/index.js)
- Typing a valid 15-character GSTIN now fetches name + address automatically (button stays as retry).
- Look-up order: customer already saved in the ERP (free) -> device cache (free, each GSTIN is fetched only once) -> secure gateway route /gst -> device key to AppyFlow.
- Every answer is checked: different GSTIN returned, address of another state, or the provider's own demo company ("AppyFlow Technologies, Ludhiana") is REJECTED, never filled in.
- Gateway setup for /gst: firebase functions:secrets:set GST_API_KEY   then   firebase deploy --only functions
  (same gateway URL as AI; key stays on the server, only signed-in staff can call it).

v38 - second GST provider: gstinapi.in (free signup, 75 lookups, no card). Key starting with "gak_" is detected automatically
  (device key: Settings -> Customers & Service -> GST key; or server: firebase functions:secrets:set GST_API_KEY). AppyFlow key still works.

v39 - GST lookup server on Cloudflare Workers (free, no card). Browsers block calling gstinapi.in directly (CORS = "Failed to fetch"),
  so worker/gst-worker.js (in the separate worker folder) relays the call. ERP: Settings -> Customers & Service -> "GST lookup server" (URL + password).
  NOTE: the ERP uses its own login (no Firebase Auth), so the Firebase gateway /gst route cannot verify a user token; the Worker uses a shared password instead.

v40 - Ledger > Edit (admin): ON/OFF "Show customer's previous pending due on this bill" (js/17-v40-prevdue.js, small block in index.html).
  ON: amount is auto-filled with the customer's older pending dues (editable), saved on the bill as prevDueOn/prevDueAmt.
  The invoice then shows one extra line under "Received / Balance Due": "Previous Due ... Total Outstanding ...". OFF = invoice identical to before.
  Bill total / received / due, ledger totals and dashboard are untouched (no double counting).

v41 - Fix A1: deleted data no longer comes back.
  Deleting an order, ledger bill, lead, service, stock item, staff account or machine-part reminder now also deletes that one record from the cloud
  (same cloudSync.deleteItem the CRM/expenses deletes already used). Only the record you delete is removed; stale phones can never delete other records.
  Files: js/01 (deleteStaffPrompt, deleteAdminLedgerInvoice, deleteLeadAction, deleteOrderAction, deleteServiceAction), js/02 (deleteStockItem, deleteMachinePart).

v42 - batch of fixes (A2 A3 B1 B2 B3 B4 B6 B8 C5)
- A2/A3: new order / lead / service ids are 4-digit (ORD-4821, LEAD-7305, SRV-1190): 9000 slots instead of 900, and an id that already exists is never reused. Old ids unchanged.
- B1: all "today" dates now use the phone's local (IST) date. Before, between 00:00 and 05:30 they were yesterday's date (payments, deliveries, new orders, leads, cash closing).
- B2: deleting a Delivered bill puts its stock back (once).
- B3: delivering an already-Delivered order no longer takes stock out twice; stock may go below 0 (-1) and rises again when new stock is added; id match preferred over name match; no more NaN stock.
- B4: "Recalculate Total From Items" now keeps courier charge and whole-rupee rounding; saving a ledger edit keeps each item's id / HSN / MRP / discount.
- B6: payment cannot be more than the bill's pending due; advance cannot be more than order total; double tap cannot save a payment twice.
- B8: free-service / part-reminder dates are month-end safe (30 Nov + 3 months = 28 Feb) and no longer drift.
- C5: dropdown lists sit above pop-ups but below toasts and the PIN lock.

v43 - Ledger from Excel JSON
- ledger-import.json (255 bills / 565 rows, from SALE_DATA_2026_Import_Ready_2.0.xlsx) is included next to index.html.
- Profile > Data Backup & Import (Admin): "Add bills from JSON" and "Replace whole old ledger with JSON" (pick the JSON file from the phone).
  Replace removes only old IMPORTED bills (payMode "Imported"), downloads a backup of them first, asks you to type REPLACE, deletes them from phone + cloud, then imports the file.
  Bills created inside the app (ORD-xxxx), customers, stock, staff are not touched.

v44 - Ledger import: unknown customers are added automatically
- Bill customer is matched by phone (last 10 digits) first, then by name (ignores case, spaces and punctuation: "K C M CAR SPA" = "KCM CAR SPA").
- If no match: a NEW customer (name, phone, email, address) is added to the Customers list together with its bills, and saved to the cloud.
- New customers now get a number id like all other customers (the old text id "IMP..." broke the customer card buttons: Dashboard / Edit).
- Customers without GST are saved as "Unregistered"; tax type becomes INTER only for a real GSTIN of another state.
- Import summary lists the names of the newly added customers.
- ledger-import.json replaced with the data from SALE_DATA_2026-2_Updated.xlsx (306 bills / 565 rows). See conversion-notes.txt.

v45 - Ledger JSON can carry old details
- A bill's first row in ledger-import.json may have "Order Extra" (delivery by / at / date, delivery proof, delivery-note info, invoice no, payments, pay mode, follow-up ...).
  importLedgerFromJson copies only known keys onto that bill. Amounts, items, customer and Sales By still come from the normal columns.
- Bundled ledger-import.json = new Excel data + details of 139 bills matched from TTESPL_Backup_2026-12-07. See details-merge-notes.txt.

v46 - Remove duplicate old app bills (js/19-v46-dedupe-ord.js)
- Profile > Data Backup & Import (Admin): "Remove duplicate old app bills (ORD-xxxx)".
- An ORD-xxxx bill with ONE clear twin in the imported ledger (same date + amount + customer) is removed; the twin first receives the details it lacks
  (delivery by/at/date, proof photo, delivery note info, invoice no, payments). Nothing the twin already has is overwritten, amounts never change, stock is NOT touched.
- Unclear ones (no twin, several twins, payment receipts that would be lost) stay as they are. Backup of removed bills is downloaded first; type DELETE to confirm.

v47 - ledger-import.json can remove duplicates itself
- Column "Remove Old Bill" (first row of a bill) = the ORD-xxxx bill that this imported bill replaces. Works on "Add bills from JSON" even when the bill already exists (it is skipped, the duplicate is still removed).
- Same safety as v46: ORD must still match (Delivered, same date + amount), details merged first, backup downloaded, type DELETE.
