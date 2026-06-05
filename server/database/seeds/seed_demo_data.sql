-- Demo data is seeded by server/scripts/seed_demo_data.js.
-- Demo users need bcrypt password hashes, so do not seed demo accounts with SQL.
--
-- Run from the server directory:
--   npm run db:seed:demo

SELECT 'Use npm run db:seed:demo from the server directory. Passwords are bcrypt-hashed in the Node seed script.' AS message;
