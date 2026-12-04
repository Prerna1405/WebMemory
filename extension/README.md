# WebMemory Chrome Extension (Manifest V3)

Capture any webpage straight into your WebMemory personal knowledge map with one click.

## Features

- Captures active tab **URL**, **title**, **favicon**, and page **meta description**
- Assign to any **collection**
- Add **resource type**, **tags**, and **quick notes**
- Live backend **connection status indicator**
- Secure JWT authentication (sign in directly or paste session token from **WebMemory → Settings**)
- Right-click context menu: **Save page to WebMemory**

## Local Installation (Chrome Developer Mode)

1. Make sure the WebMemory backend is running at `http://localhost:4000`.
2. Open Chrome (or Brave / Edge) and navigate to `chrome://extensions`.
3. Enable **Developer mode** using the toggle in the top-right corner.
4. Click **Load unpacked**.
5. Select this `extension/` folder inside the `WEBMEMORY` project directory.
6. Pin the **WebMemory** icon in your Chrome toolbar.
7. Click the icon and sign in with your account (demo: `demo@webmemory.app` / `WebMemory123!`) or paste your token from **Settings → Chrome Browser Extension Pairing**.

## Permissions Explained

- `activeTab` & `tabs`: Read current page URL, title, and favicon only when you interact with the extension.
- `storage`: Store backend URL and session token locally inside Chrome.
- `scripting`: Read `<meta name="description">` / `<meta property="og:description">` from the active page on save.
- `contextMenus`: Adds the "Save page to WebMemory" right-click shortcut.
