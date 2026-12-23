SETUP (aik dafa)
1. supabase.com par NAYA project banayein. SQL Editor me poori schema.sql paste karke Run karein.
2. Authentication > Sign In / Providers: "Allow new users to sign up" BAND karein.
3. Authentication > Users > Add user: apna email aur password (Auto Confirm on).
4. SQL Editor me (apna email likh kar) Run karein:
   insert into staff select id,email,'admin' from auth.users where email='you@example.com';
5. config.js me Project URL aur anon key likhein.
6. app.netlify.com/drop par ye poora folder drag karke chhor dein. Website live.

7. SQL Editor me upgrade.sql Run karein (ledger, vouchers, contracts).
8. Phir import-data.sql aik dafa Run karein. Ye file GitHub par upload NA karein (customers ke numbers hain).
