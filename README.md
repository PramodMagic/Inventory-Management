# Warehouse Inventory Tool (Vercel + Upstash Redis)

Frontend: index.html (static). Backend: api/*.js (Vercel serverless functions) talking to Upstash Redis.
Upstash token browser me kabhi nahi jata, sirf server (api/) use karta hai.

## 1. GitHub
    git init
    git add .
    git commit -m "inventory tool"
    git branch -M main
    git remote add origin https://github.com/<your-user>/<your-repo>.git
    git push -u origin main

## 2. Vercel
Vercel > Add New > Project > repo import. Framework: Other. Build/Output khali. Deploy.

## 3. Upstash connect
Option A (aasaan): Vercel project > Storage / Marketplace > Upstash Redis > Create > project se connect.
  Ye KV_REST_API_URL aur KV_REST_API_TOKEN env vars khud add kar deta hai.
Option B: upstash.com par Redis DB banao, REST URL aur REST TOKEN copy karo, Vercel > Settings >
  Environment Variables me UPSTASH_REDIS_REST_URL aur UPSTASH_REDIS_REST_TOKEN daalo.

## 4. Password (recommended)
Vercel env var APP_PASSWORD set karo. App khulte hi ye password maangega.
Reset API (api/reset) default band hai; chalana ho to ALLOW_RESET=true set karo.

## 5. Redeploy
Env vars add karne ke baad Deployments > Redeploy.

## Local test
    npm i -g vercel
    vercel link
    vercel env pull .env.local
    vercel dev

## Redis keys
inv:stock = hash ("SKU||BIN" -> qty), inv:tx = list of movements (JSON).
