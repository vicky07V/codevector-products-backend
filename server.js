const express = require("express");
const cors = require("cors");
const pool = require("./db");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());

function encodeCursor(data) {
  return Buffer.from(JSON.stringify(data)).toString("base64url");
}

function decodeCursor(cursor) {
  return JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
}

app.get("/", (req, res) => {
  res.json({
    message: "CodeVector Products Backend is running",
    endpoints: ["/products"]
  });
});

app.get("/products", async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 50, 100);
    const category = req.query.category || null;
    const cursor = req.query.cursor || null;

    let cursorData;

    if (cursor) {
      cursorData = decodeCursor(cursor);
    } else {
      const snapshotQuery = category
        ? `
          SELECT created_at, id
          FROM products
          WHERE category = $1
          ORDER BY created_at DESC, id DESC
          LIMIT 1
        `
        : `
          SELECT created_at, id
          FROM products
          ORDER BY created_at DESC, id DESC
          LIMIT 1
        `;

      const snapshotResult = await pool.query(
        snapshotQuery,
        category ? [category] : []
      );

      if (snapshotResult.rows.length === 0) {
        return res.json({
          data: [],
          nextCursor: null
        });
      }

      cursorData = {
        snapshot_created_at: snapshotResult.rows[0].created_at,
        snapshot_id: snapshotResult.rows[0].id,
        last_created_at: null,
        last_id: null,
        category
      };
    }

    const values = [];
    let where = [];

    if (category) {
      values.push(category);
      where.push(`category = $${values.length}`);
    }

    values.push(cursorData.snapshot_created_at);
    values.push(cursorData.snapshot_id);

    where.push(`
      (created_at, id) <= ($${values.length - 1}, $${values.length})
    `);

    if (cursorData.last_created_at && cursorData.last_id) {
      values.push(cursorData.last_created_at);
      values.push(cursorData.last_id);

      where.push(`
        (created_at, id) < ($${values.length - 1}, $${values.length})
      `);
    }

    values.push(limit + 1);

    const query = `
      SELECT id, name, category, price, created_at, updated_at
      FROM products
      WHERE ${where.join(" AND ")}
      ORDER BY created_at DESC, id DESC
      LIMIT $${values.length}
    `;

    const result = await pool.query(query, values);

    const rows = result.rows;
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;

    let nextCursor = null;

    if (hasMore) {
      const last = data[data.length - 1];

      nextCursor = encodeCursor({
        snapshot_created_at: cursorData.snapshot_created_at,
        snapshot_id: cursorData.snapshot_id,
        last_created_at: last.created_at,
        last_id: last.id,
        category
      });
    }

    res.json({
      data,
      nextCursor
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Internal server error"
    });
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});