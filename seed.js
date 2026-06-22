const fs = require("fs");
const pool = require("./db");

async function seed() {
  try {
    const schema = fs.readFileSync("./schema.sql", "utf8");
    await pool.query(schema);

    console.log("Schema created");

    await pool.query(`
      INSERT INTO products (name, category, price, created_at, updated_at)
      SELECT
        'Product ' || gs,
        (ARRAY['electronics', 'fashion', 'books', 'home', 'sports'])[floor(random() * 5 + 1)],
        round((random() * 10000 + 100)::numeric, 2),
        NOW() - (random() * interval '365 days'),
        NOW() - (random() * interval '365 days')
      FROM generate_series(1, 200000) AS gs;
    `);

    console.log("200,000 products inserted successfully");
  } catch (error) {
    console.error(error);
  } finally {
    await pool.end();
  }
}

seed();