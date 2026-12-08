# Warehouse Inventory Tool (Vercel + Upstash Redis)

Frontend: index.html. Backend: api/*.js (Vercel functions) + Upstash Redis.
Saari calculation backend par hoti hai (api/report.js), screen par sirf report dikhti hai aur Excel download hota hai.

## GitHub
    git init && git add . && git commit -m "inventory tool"
    git branch -M main
    git remote add origin https://github.com/<your-user>/<your-repo>.git
    git push -u origin main

## Vercel
Add New > Project > repo import. Framework: Other. Build/Output khali. Deploy.

## Upstash
Vercel > Storage / Marketplace > Upstash Redis > Create > project se connect (KV_REST_API_URL / KV_REST_API_TOKEN khud add hote hain).
Ya upstash.com se REST URL/TOKEN lekar UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN env vars me daalo.

## Users (zaroori: kaun-sa user kya kar raha hai)
Env var USERS set karo:  ram:pass1,sita:pass2,amit:pass3
Har movement ke saath user ka naam server save karta hai (browser se badla nahi ja sakta).
USERS khali ho to APP_PASSWORD (ek shared password) chalta hai, aur typed naam label ban jata hai.
Dono khali ho to app bina login ke khulta hai aur sab entries "guest" ke naam se jati hain.

## Redeploy
Env vars badalne ke baad Deployments > Redeploy.

## Reports (Reports tab)
User activity, Movement detail, Movement summary, Stock as on date. Show report ya Download Excel.
Detail report ek baar me 20,000 rows tak deta hai (Vercel response limit), isse zyada ho to date range chhoti karo.

## Redis keys
inv:stock = hash ("SKU||BIN" -> qty), inv:tx = list of movements (JSON, with user).
