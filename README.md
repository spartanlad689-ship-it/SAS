# Scan2Save — Zero-Waste Household Food Pantry PWA

Scan2Save is a mobile-first Progressive Web App (PWA) built with **React 19**, **TypeScript**, **Tailwind CSS**, and **Dexie IndexedDB** that helps households eliminate food waste by tracking pantry items, scanning product barcodes, and alerting before foods spoil.

## Key Features

1. **Pantry Dashboard & Expiry Tracking**
   - Header summary chips with color-coded urgency rules:
     - **RED**: Expired or ≤ 48 hours remaining (urgent).
     - **YELLOW**: 3 to 7 days remaining (including 48h to 3 days with no gaps).
     - **GREEN**: More than 7 days remaining (fresh).
   - "Use First" spotlight card displaying the 3 most urgent items for immediate cooking/consumption.
   - Quick swipe/tap actions on items: Consumed, Discarded, Donated, Extend date, Edit, Delete.
   - 5-second **Undo Toast** on all destructive or status-altering operations.
   - **"Opened" Toggle**: Recalculates expiry based on category after-opening shelf life, without ever extending beyond the original printed expiry date.

2. **Add Item (Three Methods)**
   - **Barcode Scanner**: Hardware camera feed using the native `BarcodeDetector` API when supported, automatically falling back to `@zxing/browser`. Auto-queries [Open Food Facts](https://world.openfoodfacts.org/) for name, brand, image, and category. Detects duplicates and offers quantity incrementation.
   - **Quick Pick**: 1-tap grid of common fresh household items (milk, eggs, bread, tomatoes, spinach, bananas, etc.) with pre-filled default shelf lives and zones.
   - **Manual Form**: Custom name, brand, zone, category (45+ choices), quantity, unit, price, and quick expiry buttons (`+3d`, `+1w`, `+2w`, `+1m`, `Use Default`).

3. **Zero-Waste Chef (Recipes)**
   - Smart recipe suggestions (Fridgemate Stir-Fry, Frittata, Rustic Pasta, Rescue Soup, Smoothie Bowl) matching active pantry ingredients.
   - 1-tap checkoff to mark used ingredients as consumed.

4. **Impact & Waste Metrics**
   - Monthly items consumed on time vs. discarded.
   - Sum of financial waste and financial savings in the user's currency.
   - Weekly activity comparison bar chart powered by **Recharts**.
   - Consecutive waste-free day streak tracker with eco-savings (CO₂ & water conserved).

5. **PWA & Offline Capabilities**
   - Complete offline functionality backed by IndexedDB (Dexie).
   - Service worker precaching and runtime caching via `vite-plugin-pwa`.
   - In-app install prompt for Android/Chromium and guided instructions for iOS Safari.
   - Fallback in-app expiry notification banner.
   - Full JSON and CSV export/import for data portability.

## Running Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

3. **Build for production:**
   ```bash
   npm run build
   ```

4. **Preview production build:**
   ```bash
   npm run preview
   ```
