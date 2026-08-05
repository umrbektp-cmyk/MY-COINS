# Deploy My Coins (same way you deployed Safiya)

The database is already live. This is the app that talks to it.

## 1. Test it locally first (optional but smart)
```
npm install
```
Make a file called `.env` in this folder with:
```
VITE_SUPABASE_URL=https://jvobmggejptiqdfdrtmf.supabase.co
VITE_SUPABASE_KEY=<your publishable key>
```
Then:
```
npm run dev
```
Open the link it prints. You'll see the app on your real data.
(Outside Telegram it opens the Guest/join view — that's expected. Inside
Telegram it knows who you are.)

## 2. Put it on GitHub
Create a new repo (e.g. `my-coins`) and push this folder to it.
The `.gitignore` already keeps your key and node_modules out.

## 3. Deploy on Netlify
- New site from Git → pick the repo.
- Build command: `npm run build`
- Publish directory: `dist`
- Environment variables (Site settings → Environment): add the same two
  from your `.env` (VITE_SUPABASE_URL and VITE_SUPABASE_KEY).
- Deploy. Copy the site URL.

## 4. Connect to your Telegram bot
- Open BotFather → your bot → Bot Settings → Menu Button (or /setmenubutton).
- Set the Web App URL to your Netlify URL.
- Now the bot's menu button opens the mini app.

## 5. Make yourself the owner inside Telegram
The app knows who you are by your Telegram id. To link your account to the
owner row, in Supabase → Table Editor → `mc_team` → your row (Umrbek) →
set `tg_id` to your Telegram numeric id.

Don't know your id? Open the app inside Telegram once — or message
@userinfobot on Telegram, it tells you your id. Put that number in `tg_id`.

After that, opening the app from your Telegram shows the Admin view.
Students who open it (not yet in the system) see the join screen.

## Notes
- Coins never reset. Leaderboard uses `month_coins` — to reset it monthly,
  set a Supabase scheduled job later (not required to launch).
- Security is currently open (fine for testing with a few students). Tighten
  RLS before rolling out to everyone — ask when you're ready.
- Auction is a "coming soon" screen until you add prizes.
