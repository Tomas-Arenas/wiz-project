const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.db');
db.run('ALTER TABLE appliances ADD COLUMN x REAL;', (err) => {
  console.log(err ? err.message : 'Added x column');
  db.run('ALTER TABLE appliances ADD COLUMN y REAL;', (err2) => {
    console.log(err2 ? err2.message : 'Added y column');
    db.close();
  });
});