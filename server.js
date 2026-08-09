const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// اتصال به داتابیس SQLite (ساخت فایل database.db)
const db = new sqlite3.Database('./database.db', (err) => {
    if (err) console.error('خطا در اتصال به داتابیس:', err);
    else console.log('اتصال به داتابیس SQLite برقرار شد.');
});

// ساخت جدول‌ها و افزودن افراد پیش‌فرض
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS people (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item TEXT NOT NULL,
        cost REAL NOT NULL,
        buyer TEXT NOT NULL,
        consumers TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // لیست ۱۰ نفر پیش‌فرض
    const initialPeople = ["فرید", "محمد رضا", "سروش", "صالح", "میلاد", "علی توکلی", "مهدی", "حسین", "افشین", "رضا"];
    const stmt = db.prepare("INSERT OR IGNORE INTO people (name) VALUES (?)");
    initialPeople.forEach(person => stmt.run(person));
    stmt.finalize();
});

// --- مسیرهای API ---

// ۱. دریافت لیست افراد
app.get('/api/people', (req, res) => {
    db.all("SELECT name FROM people", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows.map(r => r.name));
    });
});

// ۲. افزودن فرد جدید
app.post('/api/people', (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'نام فرد الزامی است.' });

    db.run("INSERT OR IGNORE INTO people (name) VALUES (?)", [name], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'فرد اضافه شد', name });
    });
});

// ۳. دریافت تمام تراکنش‌ها
app.get('/api/transactions', (req, res) => {
    db.all("SELECT * FROM transactions ORDER BY id DESC", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        const parsed = rows.map(r => ({ ...r, consumers: JSON.parse(r.consumers) }));
        res.json(parsed);
    });
});

// ۴. ثبت تراکنش جدید
app.post('/api/transactions', (req, res) => {
    const { item, cost, buyer, consumers } = req.body;
    if (!item || !cost || !buyer || !consumers || consumers.length === 0) {
        return res.status(400).json({ error: 'اطلاعات ورودی کامل نیست.' });
    }

    const consumersJSON = JSON.stringify(consumers);
    db.run(
        "INSERT INTO transactions (item, cost, buyer, consumers) VALUES (?, ?, ?, ?)",
        [item, cost, buyer, consumersJSON],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID, item, cost, buyer, consumers });
        }
    );
});

// ۵. حذف تراکنش
app.delete('/api/transactions/:id', (req, res) => {
    const { id } = req.params;
    db.run("DELETE FROM transactions WHERE id = ?", [id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'تراکنش حذف شد' });
    });
});

app.listen(PORT, () => {
    console.log(`سرور روی پورت ${PORT} فعال شد.`);
});