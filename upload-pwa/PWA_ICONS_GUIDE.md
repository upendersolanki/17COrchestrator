# PWA Icons Guide - Form 17C Upload App

This guide explains how to create and configure PWA icons for the Form 17C Upload application.

## Required Icons

The PWA requires the following icon files in the `upload-pwa/public/` directory:

### 1. Standard Icons
- **`icon-192x192.png`** - 192x192 pixels
- **`icon-512x512.png`** - 512x512 pixels

### 2. Maskable Icons (Recommended)
- **`icon-maskable-192x192.png`** - 192x192 pixels with safe zone
- **`icon-maskable-512x512.png`** - 512x512 pixels with safe zone

### 3. Other Assets
- **`favicon.ico`** - 32x32 or 48x48 pixels
- **`apple-touch-icon.png`** - 180x180 pixels (for iOS)

---

## Design Guidelines

### Theme
The icon should represent:
- **Voting/Democracy** - Ballot box, voting symbol, checkmark
- **Form 17C** - Document, form, or official government theme
- **India** - Can include tricolor elements (optional)

### Colors
Recommended color schemes:
1. **Official Government Theme:**
   - Primary: `#1E40AF` (Blue 700)
   - Secondary: `#FFFFFF` (White)
   - Accent: `#10B981` (Green 500)

2. **Indian Tricolor (Optional):**
   - Saffron: `#FF9933`
   - White: `#FFFFFF`
   - Green: `#138808`
   - Blue: `#000080`

### Safe Zone for Maskable Icons
- Maskable icons must have important content within the **safe zone** (center 80% of the icon)
- The outer 20% may be cropped on some devices
- Use online tools to test: https://maskable.app/

---

## Creating Icons

### Option 1: Online PWA Icon Generator (Easiest)

**Recommended Tools:**
1. **PWA Asset Generator**
   - URL: https://www.pwabuilder.com/imageGenerator
   - Upload a 512x512 PNG
   - Automatically generates all required sizes

2. **Favicon.io**
   - URL: https://favicon.io/favicon-generator/
   - Create from text, image, or emoji
   - Downloads all formats

3. **Real Favicon Generator**
   - URL: https://realfavicongenerator.net/
   - Comprehensive testing across platforms
   - Generates maskable icons

### Option 2: Design Tools

**Figma / Sketch / Adobe XD:**
1. Create a 512x512px artboard
2. Design your icon with padding (80px from edges for maskable)
3. Export as PNG at 1x, 2x sizes
4. Use online tools to generate other sizes

**Canva (Free):**
1. Create custom size: 512x512 px
2. Design icon using shapes and text
3. Download as PNG
4. Use PWA Asset Generator for other sizes

### Option 3: Use Placeholder SVG (Temporary)

We've included placeholder SVG files that can be converted to PNG:
- `upload-pwa/public/icon-placeholder.svg`

**Convert SVG to PNG:**
```bash
# Using ImageMagick
convert -background none -resize 192x192 icon-placeholder.svg icon-192x192.png
convert -background none -resize 512x512 icon-placeholder.svg icon-512x512.png

# Using Inkscape
inkscape -w 192 -h 192 icon-placeholder.svg -o icon-192x192.png
inkscape -w 512 -h 512 icon-placeholder.svg -o icon-512x512.png

# Using online converter
# https://cloudconvert.com/svg-to-png
```

---

## Icon Specifications

### 192x192 Icon
```
Filename: icon-192x192.png
Size: 192x192 pixels
Format: PNG with transparency
Purpose: Home screen, app drawer
Max file size: ~50 KB
```

### 512x512 Icon
```
Filename: icon-512x512.png
Size: 512x512 pixels
Format: PNG with transparency
Purpose: Splash screen, high-res displays
Max file size: ~150 KB
```

### Maskable Icons
```
Filename: icon-maskable-192x192.png / icon-maskable-512x512.png
Size: 192x192 / 512x512 pixels
Format: PNG (opaque background recommended)
Purpose: Adaptive icons on Android
Safe zone: Center 80% (40px / 102px padding)
```

### Favicon
```
Filename: favicon.ico
Size: 32x32 or 48x48 pixels
Format: ICO (multi-size) or PNG
Purpose: Browser tab icon
```

### Apple Touch Icon
```
Filename: apple-touch-icon.png
Size: 180x180 pixels
Format: PNG (opaque background)
Purpose: iOS home screen
```

---

## Testing Icons

### 1. PWA Installability
Test if your PWA is installable:
```bash
# Run the development server
cd upload-pwa
npm run dev

# Open in Chrome: http://localhost:3001
# Check DevTools > Application > Manifest
```

### 2. Lighthouse Audit
```bash
# Run Lighthouse audit
npx lighthouse http://localhost:3001 --view

# Check "PWA" category
# Look for "Manifest includes a maskable icon"
```

### 3. Maskable Icon Test
- Visit: https://maskable.app/editor
- Upload your maskable icon
- Test different shapes (circle, squircle, rounded square)

### 4. Cross-platform Testing
- **Android Chrome:** Install PWA, check app drawer icon
- **iOS Safari:** Add to Home Screen, check icon
- **Desktop Chrome:** Install PWA, check taskbar/dock icon

---

## Installation Instructions

Once you have created the icons:

1. **Place files in `upload-pwa/public/`:**
   ```
   upload-pwa/public/
   ├── icon-192x192.png
   ├── icon-512x512.png
   ├── icon-maskable-192x192.png  (optional)
   ├── icon-maskable-512x512.png  (optional)
   ├── favicon.ico
   └── apple-touch-icon.png
   ```

2. **Update `manifest.json` (if needed):**

   The manifest is already configured, but verify the paths:
   ```json
   {
     "icons": [
       {
         "src": "/icon-192x192.png",
         "sizes": "192x192",
         "type": "image/png",
         "purpose": "any maskable"
       },
       {
         "src": "/icon-512x512.png",
         "sizes": "512x512",
         "type": "image/png",
         "purpose": "any maskable"
       }
     ]
   }
   ```

3. **Update `app/layout.tsx` (if needed):**

   Add icon links in the `<head>`:
   ```tsx
   <link rel="icon" href="/favicon.ico" />
   <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
   ```

4. **Test the installation:**
   ```bash
   npm run build
   npm run start

   # Visit http://localhost:3001
   # Look for install prompt in browser
   ```

---

## Quick Start (5 Minutes)

**Fastest way to get icons:**

1. Go to https://www.pwabuilder.com/imageGenerator

2. Upload this text-based icon or any 512x512 image:
   - Background: Blue (#1E40AF)
   - Text: "17C" or ballot box emoji ☑️
   - Font: Bold, white

3. Click "Generate Image Package"

4. Download ZIP file

5. Extract and copy these files to `upload-pwa/public/`:
   - `windows11/Square44x44Logo.scale-100.png` → rename to `favicon.ico`
   - `android/android-launchericon-192-192.png` → `icon-192x192.png`
   - `android/android-launchericon-512-512.png` → `icon-512x512.png`
   - `ios/180.png` → `apple-touch-icon.png`

6. Done! Test the PWA.

---

## Current Status

✅ Manifest configured correctly
✅ Placeholder SVG created
⏳ PNG icons need to be generated
⏳ Icons need to be placed in `public/` folder

---

## Troubleshooting

### PWA not installable
- Check Chrome DevTools > Application > Manifest for errors
- Ensure HTTPS in production (not needed for localhost)
- Verify service worker is registered
- Check that icons exist and paths are correct

### Icons not showing
- Clear browser cache (Ctrl+Shift+Delete)
- Hard refresh (Ctrl+Shift+R)
- Uninstall and reinstall PWA
- Check file paths are correct (case-sensitive on Linux)

### Low Lighthouse score
- Optimize icon file sizes (use compression)
- Add maskable icons
- Ensure icons are square (equal width and height)

---

## Resources

- [PWA Icon Guidelines (web.dev)](https://web.dev/add-manifest/)
- [Maskable Icons Spec](https://w3c.github.io/manifest/#icon-masks)
- [PWA Builder](https://www.pwabuilder.com/)
- [Favicon Generator](https://favicon.io/)
- [Real Favicon Generator](https://realfavicongenerator.net/)
- [Maskable.app Editor](https://maskable.app/editor)

---

**Need help?** Check the troubleshooting section or refer to the PWA documentation at https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps
