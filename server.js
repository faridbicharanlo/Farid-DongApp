const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// اتصال به داتابیس ابری Supabase با تنظیمات اجباری SSL
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {
        rejectUnauthorized: false
    }
});

// ساخت جدول‌ها و افزودن افراد پیش‌فرض
async function initDB() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS people (
                id SERIAL PRIMARY KEY,
                name TEXT UNIQUE NOT NULL
            );
            CREATE TABLE IF NOT EXISTS transactions (
                id SERIAL PRIMARY KEY,
                item TEXT NOT NULL,
                cost REAL NOT NULL,
                buyer TEXT NOT NULL,
                consumers JSONB NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        const initialPeople = ["فرید", "محمد رضا", "سروش", "صالح", "میلاد", "علی توکلی", "مهدی", "حسین", "افشین", "رضا"];
        for (const name of initialPeople) {
            await pool.query('INSERT INTO people (name) VALUES ($1) ON CONFLICT (name) DO NOTHING', [name]);
        }
        console.log("داتابیس ابری با موفقیت متصل و آماده شد.");
    } catch (err) {
        console.error("خطا در راه‌اندازی داتابیس:", err.message);
    }
}
initDB();

// --- مسیر اصلی ---
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// --- APIها ---
app.get('/api/people', async (req, res) => {
    try {
        const result = await pool.query('SELECT name FROM people ORDER BY id ASC');
        res.json(result.rows.map(r => r.name));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/people', async (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'نام الزامی است' });
    try {
        await pool.query('INSERT INTO people (name) VALUES ($1) ON CONFLICT (name) DO NOTHING', [name]);
        res.json({ message: 'فرد اضافه شد', name });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/transactions', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM transactions ORDER BY id DESC');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/transactions', async (req, res) => {
    const { item, cost, buyer, consumers } = req.body;
    if (!item || !cost || !buyer || !consumers || consumers.length === 0) {
        return res.status(400).json({ error: 'اطلاعات ناقص است' });
    }
    try {
        const result = await pool.query(
            'INSERT INTO transactions (item, cost, buyer, consumers) VALUES ($1, $2, $3, $4) RETURNING *',
            [item, cost, buyer, JSON.stringify(consumers)]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/transactions/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await pool.query('DELETE FROM transactions WHERE id = $1', [id]);
        res.json({ message: 'حذف شد' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(PORT, () => console.log(`سرور روی پورت ${PORT} فعال است.`));
