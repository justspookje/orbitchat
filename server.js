const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Database = require("better-sqlite3");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*", methods: ["GET", "POST"] } });

const JWT_SECRET = process.env.JWT_SECRET || "chatapp-dev-secret";
const PORT = process.env.PORT || 3001;

// Railway: /tmp voor database (voeg Railway Volume toe voor persistent storage)
const DB_PATH = process.env.DB_PATH || "/tmp/chat.db";
const db = new Database(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at INTEGER DEFAULT (strftime('%s','now'))
  );
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender TEXT NOT NULL,
    receiver TEXT NOT NULL,
    content TEXT NOT NULL,
    read INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT (strftime('%s','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_messages_convo ON messages(sender, receiver);
`);

function auth(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Geen token" });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ error: "Ongeldig token" }); }
}

app.use(cors());
app.use(express.json());

app.post("/api/register", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: "Username en wachtwoord vereist" });
  if (!/^[a-z0-9_]{2,20}$/i.test(username)) return res.status(400).json({ error: "Username: 2-20 tekens, alleen a-z 0-9 _" });
  if (password.length < 4) return res.status(400).json({ error: "Wachtwoord minimaal 4 tekens" });
  const hash = bcrypt.hashSync(password, 10);
  try {
    db.prepare("INSERT INTO users (username, password_hash) VALUES (?, ?)").run(username, hash);
    const token = jwt.sign({ username: username.toLowerCase() }, JWT_SECRET, { expiresIn: "30d" });
    res.json({ token, username: username.toLowerCase() });
  } catch { res.status(409).json({ error: "Username al in gebruik" }); }
});

app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare("SELECT * FROM users WHERE username = ? COLLATE NOCASE").get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash))
    return res.status(401).json({ error: "Ongeldige gebruikersnaam of wachtwoord" });
  const token = jwt.sign({ username: user.username.toLowerCase() }, JWT_SECRET, { expiresIn: "30d" });
  res.json({ token, username: user.username.toLowerCase() });
});

app.get("/api/users/search", auth, (req, res) => {
  const { q } = req.query;
  if (!q) return res.json([]);
  const users = db.prepare("SELECT username FROM users WHERE username LIKE ? AND username != ? LIMIT 10").all(`%${q}%`, req.user.username);
  res.json(users.map(u => u.username));
});

app.get("/api/conversations", auth, (req, res) => {
  const me = req.user.username;
  const rows = db.prepare(`
    SELECT CASE WHEN sender = ? THEN receiver ELSE sender END AS other_user,
      content, created_at,
      SUM(CASE WHEN receiver = ? AND read = 0 THEN 1 ELSE 0 END) AS unread
    FROM messages WHERE sender = ? OR receiver = ?
    GROUP BY other_user ORDER BY created_at DESC
  `).all(me, me, me, me);
  res.json(rows);
});

app.get("/api/messages/:other", auth, (req, res) => {
  const me = req.user.username;
  const other = req.params.other;
  const msgs = db.prepare(`
    SELECT * FROM messages
    WHERE (sender = ? AND receiver = ?) OR (sender = ? AND receiver = ?)
    ORDER BY created_at ASC LIMIT 200
  `).all(me, other, other, me);
  db.prepare("UPDATE messages SET read = 1 WHERE receiver = ? AND sender = ?").run(me, other);
  res.json(msgs);
});

// Socket.IO
const onlineUsers = new Map();
io.use((socket, next) => {
  try { socket.user = jwt.verify(socket.handshake.auth.token, JWT_SECRET); next(); }
  catch { next(new Error("Auth mislukt")); }
});
io.on("connection", (socket) => {
  const u = socket.user.username;
  onlineUsers.set(u, socket.id);
  io.emit("online_users", Array.from(onlineUsers.keys()));

  socket.on("send_message", ({ to, content }) => {
    if (!content?.trim() || !to) return;
    const msg = db.prepare("INSERT INTO messages (sender, receiver, content) VALUES (?, ?, ?)").run(u, to, content.trim());
    const full = { id: msg.lastInsertRowid, sender: u, receiver: to, content: content.trim(), read: 0, created_at: Math.floor(Date.now()/1000) };
    const s = onlineUsers.get(to);
    if (s) io.to(s).emit("new_message", full);
    socket.emit("message_sent", full);
  });

  socket.on("typing", ({ to, isTyping }) => {
    const s = onlineUsers.get(to);
    if (s) io.to(s).emit("user_typing", { from: u, isTyping });
  });

  socket.on("disconnect", () => {
    onlineUsers.delete(u);
    io.emit("online_users", Array.from(onlineUsers.keys()));
  });
});

// Serve React build
const FRONTEND = path.join(__dirname, "web", "build");
app.use(express.static(FRONTEND));
app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(FRONTEND, "index.html")));

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
server.listen(PORT, () => console.log(`✅ ChatApp op poort ${PORT}`));

// Health check for Railway
