# Managing the VASTRA storefront

Sign in as an administrator and open **Storefront** in the admin sidebar. Changes stay in the current browser tab until **Publish changes** saves the whole page. Reload discards unpublished edits. If another administrator publishes first, reload and reapply your changes.

- **Identity** controls the wordmark and homepage footer.
- **Banners** accepts portrait or landscape images and muted videos. Portrait keeps the source frame visible. Vertical focus adjusts landscape crops. Set both the text and destination of each button or clear both.
- **Menus** controls the navigation order. A dropdown groups catalogue styles by department or occasion. **Links** adds named groups to dropdowns. Use existing internal routes or the suggested destinations.
- **Categories**, **Subcategories** and **Collections** bind display labels to departments, styles and occasions in the product catalogue. Add a product with the new classification first. Records tagged `sample` are excluded from homepage merchandising. Assign the two wedding roles to make couple styling available.
- **Sections** controls the content order. Select a layout and give each section a unique lowercase anchor. Check links after renaming anchors. Featured shelves can use department, style and occasion filters. Prices and stock come from products.
- **Stories** controls editorial media. **Tickers** controls the scrolling text.

The upload endpoint accepts JPEG, PNG, WebP, AVIF, MP4 and WebM up to 25 MB. Uploading creates a Cloudinary asset immediately. Removing a content entry only removes its reference, so other uses of that asset remain intact.

## Operations

The existing database has been initialized. On a **new** installation with the original catalogue and editorial assets, run `node scripts/importStorefront.js` from the backend directory to import the initial page. The importer skips an existing page. The frontend and backend use the existing environment configuration.

The public endpoint is `GET /api/storefront`. The API caches each published response for 15 seconds per process. Publishing invalidates the serving process's cache. Reload an open storefront tab to see new content. Product selections are bounded to the latest 16 records per distinct filter, merged by product ID. The full catalogue remains available through the existing paginated collections route.

Admin reads and atomic updates use `GET` and `PUT` on `/api/storefront/admin`. Send the revision returned by the read as `__v`. A stale write returns HTTP 409. Uploads use `POST /api/storefront/media` with the multipart field `file`. All three operations use the existing admin authorization middleware.
