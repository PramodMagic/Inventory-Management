const { Redis } = require('@upstash/redis');

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
});

// USERS="ram:pass1,sita:pass2" gives every person their own login, and each movement is stamped with that user.
// Without USERS, APP_PASSWORD (one shared password) is used and the typed name is the user label.
// Without both, anyone can open the app and entries are stamped "guest".
function userList() {
  return (process.env.USERS || '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
    const i = s.indexOf(':');
    return [s.slice(0, i).trim(), s.slice(i + 1)];
  });
}
function userNames() { return userList().map((u) => u[0]); }

function auth(req, res) {
  let name = '';
  try { name = decodeURIComponent(String(req.headers['x-user'] || '')).trim().slice(0, 40); } catch (e) {}
  const pw = String(req.headers['x-app-password'] || '');
  const users = userList();
  let user = null;
  if (users.length) {
    const m = users.find(([n, p]) => n.toLowerCase() === name.toLowerCase() && p === pw);
    user = m ? m[0] : null;
  } else if (process.env.APP_PASSWORD) {
    user = pw === process.env.APP_PASSWORD && name ? name : null;
  } else {
    user = name || 'guest';
  }
  if (!user) { res.status(401).json({ error: 'Wrong user or password' }); return null; }
  return user;
}

module.exports = { redis, auth, userNames };
