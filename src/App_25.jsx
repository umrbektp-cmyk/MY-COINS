import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Bell, Trophy, Gavel, Home as HomeIcon, Target, Check, X, UserPlus, Coins,
  ChevronLeft, ChevronDown, Plus, Users, Square, SquareCheck, Minus, ArrowRight,
  Clock, ShieldCheck, Wallet, CircleCheck, CircleAlert, Send, Calendar, Pencil,
  BarChart3, TrendingUp, Building, ClipboardCheck, CalendarCheck, Loader, Map as MapIcon,
  Trash2, Upload, BookOpen, Gift, Heart, MessageCircle, ChevronRight, Eye,
  Download, Flame, Mic, Star, Rocket, Award,
} from "lucide-react";
import * as api from "./data.js";

const LATE_FEE = 30; // coins docked per "Dock late fee" tap
const VOCAB_GROUP_ID = "7609e11a-e97f-4dec-aad9-b038f6ae5624"; // September Beginner — vocab test lock
const C = {
  bg: "#F6F5F1", card: "#FFFFFF", ink: "#2C2C2A", ink2: "#5F656D", muted: "#8A9098",
  line: "#ECEAE4", lineStrong: "#DCD9D1", coinFace: "#DDE0E4", coinRim: "#F0F2F4",
  coinShadow: "#A9AEB5", coinInk: "#3A3E44", coinInk2: "#5F656D",
  gold: "#F0C24B", goldInk: "#5C3D08", goldInk2: "#7A5410", goldRim: "#FADF84",
  green: "#1D9E75", greenBg: "#E1F5EE", greenInk: "#0F6E56",
  red: "#E24B4A", redBg: "#FCEBEB", redInk: "#A32D2D",
  accent: "#378ADD", accentBg: "#E6F1FB", accentInk: "#185FA5",
  warnBg: "#FAEEDA", warnInk: "#854F0B",
  // glass + section tints
  glass: "rgba(255,255,255,0.55)", glassLine: "rgba(255,255,255,0.85)",
  purpleBg: "#EEEDFE", purpleInk: "#3C3489",
  amber: "#EF9F27", amberBg: "#FAEEDA", amberInk: "#854F0B", amberInk2: "#412402",
  pinkBg: "#FBEAF0", pinkInk: "#993556",
  orbPurple: "#CECBF6", orbTeal: "#9FE1CB", orbAmber: "#FAC775",
};

// ---- Telegram context ----
const tg = typeof window !== "undefined" ? window.Telegram?.WebApp : null;
if (tg) { try { tg.ready(); tg.expand(); } catch (e) {} }
const tgUser = tg?.initDataUnsafe?.user || null;

export default function App() {
  const [db, setDb] = useState(null);
  const [err, setErr] = useState(null);
  const [identity, setIdentity] = useState(null);
  const [viewAs, setViewAs] = useState(null); // manual role switch for testing
  const [viewAsStudent, setViewAsStudent] = useState(null); // {id, name} — admin viewing a student's screen (read-only)

  const idRef = useRef(null);

  // Load the right amount of data for who's opening: students get a lean,
  // fast load of only their own data; staff/guests get the full load.
  const refresh = useCallback(async (who) => {
    const id = who || idRef.current;
    try {
      let data;
      if (id && id.role === "student" && id.student) {
        data = await api.loadForStudent(id.student.id, id.student.group_id);
      } else {
        data = await api.loadEverything();
      }
      try { window.__db = data; } catch (e) {}
      setDb(data);
      return data;
    } catch (e) { setErr(e.message || String(e)); }
  }, []);

  useEffect(() => {
    (async () => {
      // Figure out who is opening FIRST, then load only what they need.
      let who;
      try { who = await api.whoAmI(tgUser?.id); }
      catch { who = { role: "guest" }; }
      idRef.current = who;
      setIdentity(who);
      await refresh(who);
    })();
    const unsub = api.subscribeToChanges(() => refresh()); // live auto-refresh
    return unsub;
  }, [refresh]);

  if (err) return <Center><div style={{ color: C.redInk, textAlign: "center", padding: 24 }}>
    <CircleAlert size={28} /><div style={{ marginTop: 8, fontSize: 14 }}>Couldn't load data.</div>
    <div style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>{err}</div>
    <div style={{ fontSize: 12, color: C.muted, marginTop: 10 }}>Check the Supabase URL/key in your environment variables.</div>
  </div></Center>;

  if (!db || !identity) return <Center><Loader size={26} color={C.muted} className="spin" /><Spin /></Center>;

  const role = viewAs || identity.role;
  const isStaff = role === "owner" || role === "admin" || role === "teacher";
  api.setReadOnly(!!viewAsStudent); // block all student writes while viewing as a student

  return (
    <div style={{ minHeight: "100vh", padding: "12px 0" }}>
      <Spin />
      <div style={{ maxWidth: 440, margin: "0 auto", padding: "0 12px" }}>
        {/* admin viewing a specific student's screen (read-only) */}
        {viewAsStudent && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, background: C.amberBg, border: `1px solid ${C.amber}`, padding: "10px 14px", borderRadius: 12, marginBottom: 12 }}>
            <Square size={18} color={C.amberInk2} />
            <div style={{ flex: 1, fontSize: 13, color: C.amberInk2 }}>Viewing as <b>{viewAsStudent.name}</b> · read-only</div>
            <button onClick={() => setViewAsStudent(null)} style={{ ...ghostBtnSm, background: C.card }}>Exit</button>
          </div>
        )}
        {/* dev role switcher — visible only to staff, lets you preview student view */}
        {(identity.role !== "guest" && !viewAsStudent) && (
          <div style={{ display: "flex", gap: 6, background: "#E1DFD8", padding: 4, borderRadius: 12, marginBottom: 12 }}>
            {[["staff", "Admin view"], ["student", "Student view"]].map(([k, label]) => {
              const active = (k === "staff" && isStaff) || (k === "student" && role === "student");
              return <button key={k} onClick={() => setViewAs(k === "staff" ? identity.role : "student")}
                style={{ flex: 1, border: "none", borderRadius: 9, padding: "9px 0", cursor: "pointer", fontSize: 13, fontWeight: 500, background: active ? C.card : "transparent", color: active ? C.ink : C.ink2 }}>{label}</button>;
            })}
          </div>
        )}
        <div style={{ position: "relative", background: C.bg, borderRadius: 24, border: `0.5px solid ${C.line}`, overflow: "hidden", boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
          {/* soft background orbs — the glassy feel, no blur cost */}
          <Orb color={C.orbPurple} size={180} top={-50} left={-30} opacity={0.32} />
          <Orb color={C.orbTeal} size={150} top={60} right={-50} opacity={0.28} />
          <Orb color={C.orbAmber} size={150} bottom={120} left={-40} opacity={0.24} />
          <div style={{ position: "relative" }}>
            {viewAsStudent
              ? <StudentApp db={db} identity={{ role: "student", student: { id: viewAsStudent.id } }} refresh={refresh} viewOnly />
              : role === "student"
                ? <StudentApp db={db} identity={identity} refresh={refresh} />
                : isStaff
                  ? <AdminApp db={db} identity={identity} refresh={refresh} setViewAsStudent={setViewAsStudent} />
                  : <GuestApp db={db} refresh={refresh} />}
          </div>
        </div>
        <p style={{ textAlign: "center", fontSize: 11, color: "#9A968C", marginTop: 12 }}>Premier · My Coins</p>
      </div>
    </div>
  );
}

function Orb({ color, size, top, right, bottom, left, opacity }) {
  return <div style={{ position: "absolute", width: size, height: size, borderRadius: "50%", background: color, opacity, top, right, bottom, left, pointerEvents: "none" }} />;
}

// ---------------- GUEST (not yet a student) ----------------
function GuestApp({ db, refresh }) {
  const [applied, setApplied] = useState({});
  const [form, setForm] = useState(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    await api.applyToGroup(name, phone, form, tgUser?.id);
    setApplied((a) => ({ ...a, [form]: true }));
    setForm(null); setName(""); setPhone(""); setBusy(false);
  };

  return (
    <div style={{ padding: 20 }}>
      <div style={{ fontSize: 17, fontWeight: 500, marginBottom: 2 }}>Welcome to Premier Coins</div>
      <div style={{ fontSize: 13, color: C.muted, marginBottom: 16 }}>Pick your group to join. Your teacher confirms it, then you start earning coins.</div>
      {db.groups.map((g) => (
        <div key={g.id} style={{ ...glassCard, padding: "14px 16px", marginBottom: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 500 }}>{g.name}</div>
              <div style={{ fontSize: 12, color: C.muted }}>{g.branch} · {db.students.filter((s) => s.group_id === g.id).length} students</div>
            </div>
            {applied[g.id] ? <Pill bg={C.warnBg} ink={C.warnInk}>Requested</Pill>
              : <button onClick={() => setForm(g.id)} style={solidBtnSm}>Apply</button>}
          </div>
          {form === g.id && (
            <div style={{ marginTop: 12, borderTop: `0.5px solid ${C.line}`, paddingTop: 12 }}>
              <input placeholder="Your full name" value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} />
              <input placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} style={{ ...inputStyle, marginTop: 8 }} />
              <button disabled={!name || !phone || busy} onClick={submit} style={{ ...solidBtn, marginTop: 10, opacity: name && phone && !busy ? 1 : 0.4 }}>{busy ? "Sending…" : "Send request"}</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ---------------- STUDENT ----------------
function StudentApp({ db, identity, refresh, viewOnly = false }) {
  const [tab, setTab] = useState("home");
  const student = db.students.find((s) => s.id === identity.student?.id) || db.students[0];
  if (!student) return <Empty msg="No student record yet." />;
  // In view-only mode, swallow refresh so admin actions never write as the student
  const safeRefresh = viewOnly ? (async () => {}) : refresh;
  const group = db.groups.find((g) => g.id === student.group_id);
  const ledger = db.ledger.filter((l) => l.student_id === student.id);

  return (
    <>
      <div style={{ minHeight: 480 }}>
        {tab === "home" && <StudentHome student={student} group={group} ledger={ledger} db={db} go={setTab} />}
        {tab === "board" && <Leaderboard db={db} student={student} />}
        {tab === "earn" && <EarnCoin student={student} db={db} refresh={refresh} />}
        {tab === "practice" && <Practice student={student} refresh={refresh} />}
        {tab === "auction" && <AuctionView student={student} refresh={refresh} />}
        {tab === "earn-info" && <HowToEarn db={db} back={() => setTab("home")} />}
        {tab === "vocab" && <VocabSection student={student} back={() => setTab("home")} />}
        {tab === "rewards" && <RewardsSection student={student} db={db} back={() => setTab("home")} />}
        {tab === "history" && <CoinHistory student={student} ledger={ledger} back={() => setTab("home")} />}
        {tab === "attend" && <StudentAttendance student={student} db={db} back={() => setTab("home")} />}
      </div>
      <BottomNav tab={tab} setTab={setTab} items={[["home", "Home", HomeIcon], ["earn", "Earn", MapIcon], ["practice", "Practice", BookOpen], ["board", "Ranks", Trophy]]} />
    </>
  );
}

function StudentHome({ student, group, ledger, db, go }) {
  const rank = rankOf(db, student);
  const paid = db.payments.some((p) => p.student_id === student.id && p.cycle === db.cycle);
  return (
    <div style={{ padding: "20px 20px 8px", textAlign: "center" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <div style={{ textAlign: "left", fontSize: 12, color: C.ink2, lineHeight: 1.4 }}>
          {student.name}<br /><span style={{ color: C.muted }}>{group?.name} · rank #{rank}</span>
        </div>
        <Bell size={18} color={C.ink2} />
      </div>

      {/* frosted coin card */}
      <div style={{ background: C.glass, border: `0.5px solid ${C.glassLine}`, borderRadius: 20, padding: "18px 16px 16px", marginBottom: 12, marginTop: 8 }}>
        <Coin value={student.balance} />
        <Pill bg={C.greenBg} ink={C.greenInk}>🏆 Rank #{rankOf(db, student)} in your group</Pill>
      </div>

      {/* earn coin hero bar — coming soon */}
      <div onClick={() => go("earn")} style={{ background: C.amberBg, border: `1.5px solid ${C.amber}`, borderRadius: 18, padding: 15, marginBottom: 12, position: "relative", overflow: "hidden", cursor: "pointer", textAlign: "left" }}>
        <div style={{ position: "absolute", top: -35, right: -15, width: 110, height: 110, borderRadius: "50%", background: C.orbAmber, opacity: 0.45, pointerEvents: "none" }} />
        <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 13 }}>
          <div style={{ width: 50, height: 50, borderRadius: 14, background: C.amber, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <MapIcon size={26} color={C.amberInk2} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 16, fontWeight: 500, color: C.amberInk2 }}>Earn coin</span>
              <span style={{ background: C.amber, color: C.amberInk2, fontSize: 11, fontWeight: 500, padding: "2px 8px", borderRadius: 20 }}>play</span>
            </div>
            <div style={{ marginTop: 3, fontSize: 12, color: C.amberInk }}>Answer questions, climb stages, win coins</div>
          </div>
          <ArrowRight size={20} color={C.amberInk} />
        </div>
      </div>

      <div style={{ ...glassCard, padding: "12px 14px", textAlign: "left", marginBottom: 12, display: "flex", alignItems: "center", gap: 10, background: paid ? C.greenBg : C.glass, border: `0.5px solid ${paid ? "#BEE6D6" : C.glassLine}` }}>
        {paid ? <CircleCheck size={22} color={C.green} /> : <Wallet size={22} color={C.muted} />}
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 11, color: paid ? C.greenInk : C.muted }}>{db.cycle} payment</div>
          <div style={{ fontSize: 13, color: paid ? C.greenInk : C.ink }}>{paid ? "Paid — thank you!" : group ? `Due ${ordinal(group.due_day)} · ${fmtSom(group.fee)}` : ""}</div>
        </div>
        {!paid && <Pill bg={C.warnBg} ink={C.warnInk}>Due</Pill>}
      </div>

      <div style={{ ...glassCard, padding: "14px 16px", textAlign: "left", marginBottom: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <span style={{ fontSize: 12, color: C.muted }}>Recent</span>
          {ledger.length > 3 && <button onClick={() => go("history")} style={{ ...linkBtn, fontSize: 12 }}>See all</button>}
        </div>
        {ledger.length === 0 && <div style={{ fontSize: 13, color: C.muted, padding: "8px 0" }}>No activity yet — earn your first coins!</div>}
        {ledger.slice(0, 3).map((l, i, arr) => (
          <div key={l.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: i < arr.length - 1 ? `0.5px solid ${C.line}` : "none", fontSize: 14 }}>
            <div><div>{l.reason}</div>{l.note && <div style={{ fontSize: 11, color: C.muted }}>{l.note}</div>}<div style={{ fontSize: 11, color: C.muted }}>{fmtWhen(l.created_at)}</div></div>
            <span style={{ fontWeight: 500, color: l.amount >= 0 ? C.green : C.red }}>{l.amount >= 0 ? "+" : "−"}{Math.abs(l.amount)}</span>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 8 }}>
        <MiniTile icon={Trophy} label="Leaderboard" tint={C.pinkBg} tintInk={C.pinkInk} onClick={() => go("board")} />
        <MiniTile icon={Gavel} label="Auction" tint={C.purpleBg} tintInk={C.purpleInk} onClick={() => go("auction")} />
      </div>
      <div style={{ display: "flex", gap: 10, marginBottom: 8 }}>
        <MiniTile icon={ClipboardCheck} label="My attendance" tint={C.accentBg} tintInk={C.accentInk} onClick={() => go("attend")} />
        <MiniTile icon={Coins} label="Coin history" tint={C.purpleBg} tintInk={C.purpleInk} onClick={() => go("history")} />
      </div>
      <div style={{ display: "flex", gap: 10, marginBottom: 8 }}>
        <MiniTile icon={Gift} label="How to earn coins" tint={C.greenBg} tintInk={C.greenInk} onClick={() => go("earn-info")} />
        <MiniTile icon={Award} label="My rewards" tint={C.amberBg} tintInk={C.amberInk2} onClick={() => go("rewards")} />
      </div>
      {student.group_id === VOCAB_GROUP_ID && <div style={{ display: "flex", gap: 10, marginBottom: 8 }}>
        <MiniTile icon={BookOpen} label="Vocabulary" tint={C.accentBg} tintInk={C.accentInk} onClick={() => go("vocab")} />
      </div>}
      <HomeBadgeRow student={student} go={go} />
    </div>
  );
}

function Coin({ value }) {
  return (
    <div style={{ width: 150, height: 150, margin: "12px auto 16px", borderRadius: "50%", background: C.coinFace, border: `6px solid ${C.coinRim}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", boxShadow: `inset 0 -8px 22px ${C.coinShadow}, inset 0 8px 22px #FFFFFF` }}>
      <div style={{ fontSize: 42, fontWeight: 600, color: C.coinInk, lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 10, color: C.coinInk2, letterSpacing: 2, marginTop: 3 }}>PREMIER COINS</div>
    </div>
  );
}

function Leaderboard({ db, student }) {
  const [scope, setScope] = useState("group"); // group | global
  const group = db.groups.find((g) => g.id === student.group_id);

  return (
    <div style={{ padding: 20 }}>
      <div style={{ textAlign: "center", marginBottom: 12 }}><div style={{ fontSize: 16, fontWeight: 500 }}>Leaderboard</div></div>
      <div style={{ display: "flex", gap: 6, background: "#EDECE6", padding: 3, borderRadius: 10, marginBottom: 16 }}>
        {[["group", "My group"], ["global", "All students"]].map(([k, l]) => (
          <button key={k} onClick={() => setScope(k)} style={{ flex: 1, border: "none", borderRadius: 8, padding: "8px 0", cursor: "pointer", fontSize: 13, fontWeight: 500, background: scope === k ? C.card : "transparent", color: scope === k ? C.ink : C.ink2 }}>{l}</button>
        ))}
      </div>
      {scope === "group"
        ? <GroupBoard db={db} student={student} group={group} />
        : <GlobalBoard db={db} student={student} />}
    </div>
  );
}

function GroupBoard({ db, student, group }) {
  const mates = db.students.filter((s) => s.group_id === student.group_id).sort((a, b) => b.balance - a.balance);
  const top3 = mates.slice(0, 3), rest = mates.slice(3);
  const pod = (r) => r === 0 ? { bg: C.gold, ink: C.goldInk, sub: C.goldInk2, av: 52, rim: C.goldRim } : r === 1 ? { bg: C.coinFace, ink: C.coinInk, sub: C.coinInk2, av: 44, rim: C.coinRim } : { bg: "#E0C9A8", ink: C.goldInk, sub: C.goldInk2, av: 44, rim: "#EAD9BF" };
  return (
    <>
      <div style={{ textAlign: "center", marginBottom: 6, fontSize: 12, color: C.muted }}>{group?.name}</div>
      <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 10, margin: "16px 0" }}>
        {[1, 0, 2].map((idx) => { const s = top3[idx]; if (!s) return null; const p = pod(idx); const me = s.id === student.id;
          return (
            <div key={s.id} style={{ textAlign: "center" }}>
              <div style={{ width: p.av, height: p.av, borderRadius: "50%", background: me ? C.accentBg : p.bg, color: me ? C.accentInk : p.ink, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 600, margin: "0 auto", border: `2px solid ${p.rim}`, fontSize: p.av > 48 ? 15 : 13 }}>{initials(s.name)}</div>
              <div style={{ fontSize: 12, marginTop: 4, fontWeight: me ? 600 : 400 }}>{me ? "You" : s.name.split(" ")[0]}</div>
              <div style={{ background: p.bg, borderRadius: "8px 8px 0 0", padding: idx === 0 ? "12px 6px" : "8px 6px", marginTop: 4, width: 60 }}><div style={{ fontSize: 15, fontWeight: 600, color: p.ink }}>{s.balance}</div><div style={{ fontSize: 11, color: p.sub }}>#{idx + 1}</div></div>
            </div>);
        })}
      </div>
      <div style={{ ...glassCard, overflow: "hidden" }}>
        {rest.map((s, i) => { const me = s.id === student.id;
          return <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", borderBottom: i < rest.length - 1 ? `0.5px solid ${C.line}` : "none", background: me ? C.accentBg : "transparent" }}><span style={{ width: 20, color: C.muted, fontSize: 13 }}>{i + 4}</span><div style={{ width: 30, height: 30, borderRadius: "50%", background: "#E4E6E9", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: C.ink2 }}>{initials(s.name)}</div><span style={{ flex: 1, fontSize: 14, fontWeight: me ? 600 : 400 }}>{me ? "You" : s.name.split(" ")[0]}</span><span style={{ fontWeight: 500, fontSize: 14 }}>{s.balance}</span></div>;
        })}
        {mates.length === 0 && <Empty msg="No students in this group yet." />}
      </div>
    </>
  );
}

function GlobalBoard({ db, student }) {
  // rank ALL students by all-time balance
  const ranked = db.students.slice().sort((a, b) => b.balance - a.balance).map((s, i) => ({ ...s, rank: i + 1 }));
  const top = ranked.slice(0, 50);
  const me = ranked.find((s) => s.id === student.id);
  const meInTop = me && me.rank <= 50;
  const groupName = (gid) => db.groups.find((g) => g.id === gid)?.name || "";
  return (
    <>
      <div style={{ textAlign: "center", marginBottom: 10, fontSize: 12, color: C.muted }}>All-time · every student ({ranked.length})</div>
      {me && <div style={{ ...glassCard, padding: "12px 16px", marginBottom: 12, background: C.accentBg, border: `0.5px solid #BBD8F5`, display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ fontSize: 18, fontWeight: 600, color: C.accentInk, minWidth: 40 }}>#{me.rank}</div>
        <div style={{ flex: 1 }}><div style={{ fontSize: 14, fontWeight: 600, color: C.accentInk }}>You</div><div style={{ fontSize: 11, color: C.accentInk }}>{groupName(me.group_id)}</div></div>
        <div style={{ fontSize: 16, fontWeight: 600, color: C.accentInk }}>{me.balance}</div>
      </div>}
      <div style={{ ...glassCard, overflow: "hidden" }}>
        {top.map((s, i) => { const isMe = s.id === student.id;
          const medal = s.rank === 1 ? C.gold : s.rank === 2 ? C.coinFace : s.rank === 3 ? "#E0C9A8" : null;
          return <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", borderBottom: i < top.length - 1 ? `0.5px solid ${C.line}` : "none", background: isMe ? C.accentBg : "transparent" }}>
            <span style={{ width: 26, textAlign: "center", fontSize: 13, fontWeight: s.rank <= 3 ? 700 : 400, color: s.rank <= 3 ? C.goldInk : C.muted }}>{s.rank}</span>
            <div style={{ width: 30, height: 30, borderRadius: "50%", background: medal || "#E4E6E9", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: medal ? C.goldInk : C.ink2 }}>{initials(s.name)}</div>
            <div style={{ flex: 1 }}><span style={{ fontSize: 14, fontWeight: isMe ? 600 : 400 }}>{isMe ? "You" : s.name.split(" ")[0]}</span><div style={{ fontSize: 11, color: C.muted }}>{groupName(s.group_id)}</div></div>
            <span style={{ fontWeight: 500, fontSize: 14 }}>{s.balance}</span>
          </div>;
        })}
        {ranked.length === 0 && <Empty msg="No students yet." />}
      </div>
    </>
  );
}

// ---------------- EARN COIN (student play) ----------------
function EarnCoin({ student, db, refresh }) {
  const [quiz, setQuiz] = useState(null);
  const [stageId, setStageId] = useState(null);
  const [room, setRoom] = useState(null);

  const load = async () => { const q = await api.loadQuiz(student.id); setQuiz(q); return q; };
  useEffect(() => { load(); }, [student.id]);

  if (!quiz) return <div style={{ padding: 20 }}><Empty msg="Loading…" /></div>;

  if (room) {
    const qs = quiz.questions.filter((q) => q.room_id === room.id).sort((a, b) => a.sort_order - b.sort_order);
    const prog = quiz.progress.find((p) => p.room_id === room.id);
    return <RoomPlay student={student} room={room} questions={qs} alreadyDone={!!prog?.completed}
      onFinish={(correct, total) => api.finishRoom(student.id, room.id, correct, total)}
      onAbandon={(total) => api.abandonRoom(student.id, room.id, total)}
      back={async () => { setRoom(null); await load(); await refresh(); }} />;
  }
  if (stageId) {
    const stage = quiz.stages.find((s) => s.id === stageId);
    const rooms = quiz.rooms.filter((r) => r.stage_id === stageId).sort((a, b) => a.number - b.number);
    return <StageRooms stage={stage} rooms={rooms} progress={quiz.progress} questions={quiz.questions}
      openRoom={setRoom} back={() => setStageId(null)} />;
  }
  return <StageMap quiz={quiz} student={student} openStage={setStageId} />;
}

function StageMap({ quiz, student, openStage }) {
  const stages = quiz.stages.sort((a, b) => a.sort_order - b.sort_order);
  const totalEarned = quiz.progress.reduce((a, p) => a + p.coins_earned, 0);
  const roomsDone = quiz.progress.filter((p) => p.completed).length;
  return (
    <div style={{ padding: 20 }}>
      <div style={{ textAlign: "center", marginBottom: 4 }}><div style={{ fontSize: 18, fontWeight: 500 }}>Earn coin</div><div style={{ fontSize: 12, color: C.muted }}>Climb the stages · win coins</div></div>
      <div style={{ display: "flex", gap: 10, margin: "14px 0" }}>
        <Stat label="Coins won" value={totalEarned} tone={C.amberInk} />
        <Stat label="Rooms done" value={roomsDone} />
      </div>
      {stages.length === 0 && <Empty msg="No stages yet — check back soon!" />}
      {stages.map((s, i) => {
        const rooms = quiz.rooms.filter((r) => r.stage_id === s.id);
        const done = rooms.filter((r) => quiz.progress.find((p) => p.room_id === r.id && p.completed)).length;
        const prevStage = i > 0 ? stages[i - 1] : null;
        const prevRooms = prevStage ? quiz.rooms.filter((r) => r.stage_id === prevStage.id) : [];
        const prevDone = prevRooms.length > 0 && prevRooms.every((r) => quiz.progress.find((p) => p.room_id === r.id && p.completed));
        const locked = i > 0 && prevRooms.length > 0 && !prevDone;
        const pct = rooms.length ? Math.round((done / rooms.length) * 100) : 0;
        return (
          <div key={s.id} onClick={() => !locked && rooms.length && openStage(s.id)} style={{ ...glassCard, padding: "14px 16px", marginBottom: 10, cursor: locked || !rooms.length ? "default" : "pointer", opacity: locked ? 0.55 : 1, background: C.amberBg, border: `1px solid ${C.amber}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ width: 42, height: 42, borderRadius: 12, background: C.amber, color: C.amberInk2, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, fontWeight: 600, flexShrink: 0 }}>{i + 1}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: 500, color: C.amberInk2 }}>{s.title}</div>
                <div style={{ fontSize: 12, color: C.amberInk }}>{s.level} · {done}/{rooms.length} rooms</div>
              </div>
              {locked ? <span style={{ fontSize: 11, color: C.amberInk }}>Locked</span> : <ArrowRight size={20} color={C.amberInk} />}
            </div>
            {rooms.length > 0 && !locked && <div style={{ height: 6, background: "rgba(255,255,255,0.6)", borderRadius: 6, marginTop: 10, overflow: "hidden" }}><div style={{ width: `${pct}%`, height: "100%", background: C.amber }} /></div>}
          </div>
        );
      })}
    </div>
  );
}

function StageRooms({ stage, rooms, progress, questions, openRoom, back }) {
  return (
    <div style={{ padding: 20 }}>
      <button onClick={back} style={{ ...linkBtn, marginBottom: 14 }}><ChevronLeft size={16} /> Stages</button>
      <div style={{ fontSize: 16, fontWeight: 500 }}>{stage?.title}</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 10 }}>{stage?.level} · tap a room to play</div>
      <div style={{ ...glassCard, padding: 12, marginBottom: 14, background: C.amberBg, border: `0.5px solid ${C.amber}` }}>
        <div style={{ fontSize: 13, color: C.amberInk2, lineHeight: 1.5 }}>🎯 Finish all rooms in this stage to become an <b>Expert at {stage?.level} level</b>! Complete each room in order.</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {rooms.map((r, i) => {
          const prog = progress.find((p) => p.room_id === r.id);
          const done = !!prog?.completed;
          const qCount = questions.filter((q) => q.room_id === r.id).length;
          const prev = i > 0 ? rooms[i - 1] : null;
          const prevDone = !prev || progress.find((p) => p.room_id === prev.id && p.completed);
          const locked = !prevDone;
          const empty = qCount === 0;
          return (
            <div key={r.id} onClick={() => !locked && !empty && openRoom(r)} style={{ ...glassCard, padding: 14, textAlign: "center", cursor: locked || empty ? "default" : "pointer", opacity: locked || empty ? 0.5 : 1, background: done ? C.greenBg : C.glass, border: `1px solid ${done ? "#BEE6D6" : C.glassLine}` }}>
              <div style={{ width: 38, height: 38, borderRadius: "50%", background: done ? C.green : C.amber, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 6px", fontSize: 15, fontWeight: 600 }}>{done ? <Check size={18} /> : r.number}</div>
              <div style={{ fontSize: 13, fontWeight: 500 }}>{r.title || `Room ${r.number}`}</div>
              <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{locked ? "Locked" : empty ? "No questions" : done ? `Best ${prog.best_score}/${prog.total_q}` : `${qCount} questions`}</div>
            </div>
          );
        })}
        {rooms.length === 0 && <Empty msg="No rooms in this stage yet." />}
      </div>
    </div>
  );
}

function RoomPlay({ student, room, questions, alreadyDone, back, onFinish, onAbandon }) {
  const [stage, setStage] = useState(alreadyDone ? "quiz" : "intro"); // intro | quiz | done
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [picked, setPicked] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  if (questions.length === 0) return <div style={{ padding: 20 }}><button onClick={back} style={linkBtn}><ChevronLeft size={16} /> Back</button><Empty msg="No questions here yet." /></div>;

  const q = questions[idx];
  const isLast = idx === questions.length - 1;

  // Intro warning screen (Uzbek) — only for a fresh, coin-earning attempt
  if (stage === "intro") {
    return (
      <div style={{ padding: 20, textAlign: "center" }}>
        <div style={{ width: 72, height: 72, borderRadius: "50%", background: C.warnBg, border: `2px solid ${C.amber}`, display: "flex", alignItems: "center", justifyContent: "center", margin: "20px auto 16px" }}><CircleAlert size={34} color={C.amberInk2} /></div>
        <div style={{ fontSize: 18, fontWeight: 500, marginBottom: 4 }}>{room?.title || "Room"}</div>
        {room?.description && <div style={{ ...glassCard, padding: 14, textAlign: "left", marginBottom: 12, background: C.accentBg, border: `0.5px solid #BBD8F5` }}>
          <div style={{ fontSize: 13, color: C.accentInk, lineHeight: 1.6 }}>{room.description}</div>
        </div>}
        <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 8, color: C.amberInk2 }}>Diqqat!</div>
        <div style={{ ...glassCard, padding: 16, textAlign: "left", marginBottom: 16 }}>
          <div style={{ fontSize: 14, color: C.ink, lineHeight: 1.7 }}>
            • Bu xonada {questions.length} ta savol bor.<br />
            • Har 2 ta to‘g‘ri javob uchun <b>1 tanga</b> olasiz.<br />
            • Tangalar faqat xonani <b>oxirigacha</b> tugatgach beriladi.<br />
            • Agar tugatmasdan chiqib ketsangiz, bu xona <b>0 tanga</b> bilan yopiladi va qayta urinib bo‘lmaydi.<br />
            • Javoblar faqat oxirida ko‘rsatiladi.
          </div>
        </div>
        <button onClick={() => setStage("quiz")} style={{ ...solidBtn, background: C.amber, color: C.amberInk2 }}>Boshlash <ArrowRight size={16} /></button>
        <button onClick={back} style={{ ...ghostBtn, marginTop: 10 }}>Orqaga</button>
      </div>
    );
  }

  const choose = (k) => { if (picked) return; setPicked(k); setAnswers((a) => ({ ...a, [q.id]: k })); };
  const next = async () => {
    if (isLast) {
      const correct = questions.filter((qq) => answers[qq.id] === qq.correct).length;
      setBusy(true);
      const res = await onFinish(correct, questions.length);
      setResult({ correct, total: questions.length, paid: res.paid });
      setBusy(false); setStage("done");
    } else { setIdx(idx + 1); setPicked(null); }
  };

  // Leaving mid-quiz — confirm in Uzbek, then lock at 0 coins
  const tryLeave = () => {
    if (alreadyDone) { back(); return; } // redo/practice run — safe to leave
    setConfirmLeave(true);
  };
  const doLeave = async () => {
    setBusy(true);
    if (onAbandon) await onAbandon(questions.length); // lock at 0 coins
    setBusy(false);
    back();
  };

  if (stage === "done" && result) {
    return (
      <div style={{ padding: 20, textAlign: "center" }}>
        <div style={{ width: 72, height: 72, borderRadius: "50%", background: C.amberBg, border: `2px solid ${C.amber}`, display: "flex", alignItems: "center", justifyContent: "center", margin: "10px auto 14px" }}><Trophy size={34} color={C.amberInk2} /></div>
        <div style={{ fontSize: 20, fontWeight: 500 }}>{result.correct}/{result.total} correct</div>
        <div style={{ fontSize: 14, color: C.muted, marginTop: 4 }}>
          {result.paid > 0 ? `You earned ${result.paid} coin${result.paid > 1 ? "s" : ""}!` : alreadyDone ? "Practice run — no coins on redo" : "No coins this time"}
        </div>
        <div style={{ ...glassCard, overflow: "hidden", marginTop: 16, textAlign: "left" }}>
          {questions.map((qq, i) => { const ok = answers[qq.id] === qq.correct;
            return <div key={qq.id} style={{ padding: "11px 14px", borderBottom: i < questions.length - 1 ? `0.5px solid ${C.line}` : "none" }}>
              <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>{ok ? <CircleCheck size={18} color={C.green} style={{ flexShrink: 0, marginTop: 1 }} /> : <CircleAlert size={18} color={C.red} style={{ flexShrink: 0, marginTop: 1 }} />}<div style={{ flex: 1 }}><div style={{ fontSize: 13 }}>{qq.question}</div><div style={{ fontSize: 12, color: ok ? C.green : C.red, marginTop: 2 }}>{ok ? "Correct" : `Your answer: ${qq["option_" + (answers[qq.id] || "a")] || "—"} · Correct: ${qq["option_" + qq.correct]}`}</div></div></div>
            </div>;
          })}
        </div>
        <button onClick={back} style={{ ...solidBtn, marginTop: 16 }}>Done</button>
      </div>
    );
  }

  // Leave-confirmation overlay (Uzbek)
  if (confirmLeave) {
    return (
      <div style={{ padding: 20, textAlign: "center" }}>
        <div style={{ width: 64, height: 64, borderRadius: "50%", background: C.redBg, display: "flex", alignItems: "center", justifyContent: "center", margin: "24px auto 14px" }}><CircleAlert size={30} color={C.red} /></div>
        <div style={{ fontSize: 17, fontWeight: 500, marginBottom: 8 }}>Chindan chiqmoqchimisiz?</div>
        <div style={{ fontSize: 14, color: C.ink2, lineHeight: 1.6, marginBottom: 18, maxWidth: 300, margin: "0 auto 18px" }}>Agar hozir chiqsangiz, bu xona <b>0 tanga</b> bilan yopiladi va qayta ochib bo‘lmaydi.</div>
        <button disabled={busy} onClick={doLeave} style={{ ...solidBtn, background: C.red }}>{busy ? "…" : "Ha, chiqaman (0 tanga)"}</button>
        <button onClick={() => setConfirmLeave(false)} style={{ ...ghostBtn, marginTop: 10 }}>Yo‘q, davom etaman</button>
      </div>
    );
  }

  return (
    <div style={{ padding: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <button onClick={tryLeave} style={linkBtn}><X size={18} /></button>
        <div style={{ flex: 1, height: 6, background: C.line, borderRadius: 6, overflow: "hidden" }}><div style={{ width: `${((idx + 1) / questions.length) * 100}%`, height: "100%", background: C.amber }} /></div>
        <span style={{ fontSize: 12, color: C.muted }}>{idx + 1}/{questions.length}</span>
      </div>
      {alreadyDone && <div style={{ fontSize: 11, color: C.amberInk, background: C.amberBg, padding: "6px 10px", borderRadius: 8, marginBottom: 12, textAlign: "center" }}>Practice run — you already earned coins here</div>}
      <div style={{ fontSize: 17, fontWeight: 500, marginBottom: 16, minHeight: 50 }}>{q.question}</div>
      {["a", "b", "c", "d"].map((k) => {
        // NO right/wrong reveal during the quiz — only show which one is picked
        const isPicked = picked === k;
        const bg = isPicked ? C.accentBg : C.card;
        const border = isPicked ? C.accent : C.lineStrong;
        const color = isPicked ? C.accentInk : C.ink;
        return (
          <div key={k} onClick={() => choose(k)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 14px", borderRadius: 12, border: `1.5px solid ${border}`, background: bg, marginBottom: 10, cursor: picked ? "default" : "pointer" }}>
            <div style={{ width: 28, height: 28, borderRadius: "50%", background: isPicked ? C.accent : "#E4E6E9", color: isPicked ? "#fff" : C.ink2, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 600, flexShrink: 0 }}>{k.toUpperCase()}</div>
            <span style={{ fontSize: 15, color }}>{q["option_" + k]}</span>
          </div>
        );
      })}
      {picked && <button disabled={busy} onClick={next} style={{ ...solidBtn, background: C.amber, color: C.amberInk2, marginTop: 6 }}>{busy ? "Saving…" : isLast ? "Finish" : "Next"} <ArrowRight size={16} /></button>}
    </div>
  );
}

// ---------------- FREESTYLE PRACTICE ----------------
function Practice({ student, refresh }) {
  const [data, setData] = useState(null);
  const [cat, setCat] = useState("grammar");
  const [topic, setTopic] = useState(null);

  const load = async () => { const d = await api.loadPractice(student.id); setData(d); return d; };
  useEffect(() => { load(); }, [student.id]);

  if (!data) return <div style={{ padding: 20 }}><Empty msg="Loading…" /></div>;

  if (topic) {
    const qs = data.questions.filter((q) => q.topic_id === topic.id).sort((a, b) => a.sort_order - b.sort_order);
    const prog = data.progress.find((p) => p.topic_id === topic.id);
    return <RoomPlay student={student} room={topic} questions={qs} alreadyDone={!!prog?.completed}
      onFinish={(correct, total) => api.finishPractice(student.id, topic.id, correct, total)}
      onAbandon={(total) => api.abandonPractice(student.id, topic.id, total)}
      back={async () => { setTopic(null); await load(); await refresh(); }} />;
  }

  const topics = data.topics.filter((t) => t.category === cat).sort((a, b) => a.sort_order - b.sort_order);
  const totalEarned = data.progress.reduce((a, p) => a + p.coins_earned, 0);

  return (
    <div style={{ padding: 20 }}>
      <div style={{ textAlign: "center", marginBottom: 4 }}><div style={{ fontSize: 18, fontWeight: 500 }}>Practice</div><div style={{ fontSize: 12, color: C.muted }}>Any topic, anytime · coins on first finish</div></div>
      <div style={{ display: "flex", gap: 10, margin: "14px 0" }}>
        <Stat label="Coins won" value={totalEarned} tone={C.purpleInk} />
        <Stat label="Topics done" value={data.progress.filter((p) => p.completed).length} />
      </div>
      <div style={{ display: "flex", gap: 6, background: "#EDECE6", padding: 3, borderRadius: 10, marginBottom: 14 }}>
        {[["grammar", "Grammar"], ["vocab", "Vocabulary"]].map(([k, l]) => (
          <button key={k} onClick={() => setCat(k)} style={{ flex: 1, border: "none", borderRadius: 8, padding: "8px 0", cursor: "pointer", fontSize: 13, fontWeight: 500, background: cat === k ? C.card : "transparent", color: cat === k ? C.ink : C.ink2 }}>{l}</button>
        ))}
      </div>
      {topics.length === 0 && <Empty msg="No topics here yet." />}
      {topics.map((t) => {
        const qCount = data.questions.filter((q) => q.topic_id === t.id).length;
        const prog = data.progress.find((p) => p.topic_id === t.id);
        const done = !!prog?.completed;
        const empty = qCount === 0;
        return (
          <div key={t.id} onClick={() => !empty && setTopic(t)} style={{ ...glassCard, padding: "12px 14px", marginBottom: 8, display: "flex", alignItems: "center", gap: 10, cursor: empty ? "default" : "pointer", opacity: empty ? 0.5 : 1, background: done ? C.greenBg : C.glass, border: `0.5px solid ${done ? "#BEE6D6" : C.glassLine}` }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: done ? C.green : C.purpleBg, color: done ? "#fff" : C.purpleInk, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{done ? <Check size={17} /> : <BookOpen size={17} />}</div>
            <div style={{ flex: 1 }}><div style={{ fontSize: 14 }}>{t.name}</div><div style={{ fontSize: 11, color: C.muted }}>{empty ? "Coming soon" : done ? `Best ${prog.best_score}/${prog.total_q}` : `${qCount} questions`}</div></div>
            {!empty && <ArrowRight size={18} color={C.muted} />}
          </div>
        );
      })}
    </div>
  );
}

function EarnComingSoon() {
  return (
    <div style={{ padding: 20 }}>
      <div style={{ textAlign: "center", padding: "20px 0 8px" }}>
        <div style={{ width: 72, height: 72, borderRadius: 20, background: C.amberBg, border: `1.5px solid ${C.amber}`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px", position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", top: -20, right: -10, width: 60, height: 60, borderRadius: "50%", background: C.orbAmber, opacity: 0.5 }} />
          <MapIcon size={34} color={C.amberInk2} style={{ position: "relative" }} />
        </div>
        <div style={{ fontSize: 18, fontWeight: 500 }}>Earn coin</div>
        <div style={{ fontSize: 13, color: C.muted, marginTop: 4, maxWidth: 280, margin: "4px auto 0", lineHeight: 1.5 }}>A quiz adventure is on the way. Climb a map of stages, answer questions, and win a coin for every right answer.</div>
        <Pill bg={C.amberBg} ink={C.amberInk} style={{ marginTop: 14 }}><Clock size={12} style={{ verticalAlign: -2, marginRight: 4 }} />Coming soon</Pill>
      </div>
      <div style={{ ...glassCard, padding: "16px", marginTop: 16 }}>
        <div style={{ fontSize: 12, color: C.muted, marginBottom: 10 }}>What's coming</div>
        {[[MapIcon, "A map of stages to climb"], [Target, "10 rooms in every stage"], [Coins, "1 coin for each correct answer"], [CircleCheck, "See what you got right and wrong"]].map(([Icon, txt], i, arr) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderBottom: i < arr.length - 1 ? `0.5px solid ${C.line}` : "none" }}>
            <Icon size={18} color={C.amberInk} />
            <span style={{ fontSize: 14, color: C.ink }}>{txt}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- HOW TO EARN COINS (style C coloured cards) ----------------
function HowToEarn({ db, back }) {
  const earnTints = [
    { bg: C.greenBg, icon: C.green, ink: C.greenInk, I: Wallet },
    { bg: C.purpleBg, icon: C.purpleInk, ink: C.purpleInk, I: UserPlus },
    { bg: C.amberBg, icon: C.amberInk, ink: C.amberInk2, I: CalendarCheck },
    { bg: C.accentBg, icon: C.accentInk, ink: C.accentInk, I: BookOpen },
    { bg: C.pinkBg, icon: C.pinkInk, ink: C.pinkInk, I: Coins },
  ];
  const all = db.reasonRows || [];
  const earn = all.filter((r) => (r.coin_value || 0) > 0).sort((a, b) => b.coin_value - a.coin_value);
  const lose = all.filter((r) => (r.coin_value || 0) < 0).sort((a, b) => a.coin_value - b.coin_value);
  return (
    <div style={{ padding: 20 }}>
      <button onClick={back} style={{ ...linkBtn, marginBottom: 14 }}><ChevronLeft size={16} /> Back</button>
      <div style={{ fontSize: 18, fontWeight: 500, marginBottom: 2 }}>Coins guide</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 16 }}>How to earn coins — and what makes you lose them.</div>

      <div style={{ fontSize: 13, fontWeight: 600, color: C.green, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}><Coins size={16} /> How to earn</div>
      {earn.length === 0 && <Empty msg="No earning methods set yet." />}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
        {earn.map((r, i) => { const t = earnTints[i % earnTints.length]; const I = t.I;
          return (
            <div key={r.id} style={{ background: t.bg, borderRadius: 14, padding: 14, display: "flex", alignItems: "center", gap: 12 }}>
              <I size={26} color={t.icon} />
              <span style={{ flex: 1, fontSize: 14, fontWeight: 500, color: t.ink }}>{r.label}</span>
              <span style={{ fontSize: 20, fontWeight: 600, color: t.icon }}>+{r.coin_value}</span>
            </div>
          );
        })}
      </div>

      {lose.length > 0 && <>
        <div style={{ fontSize: 13, fontWeight: 600, color: C.red, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}><CircleAlert size={16} /> What makes you lose coins</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {lose.map((r) => (
            <div key={r.id} style={{ background: C.redBg, borderRadius: 14, padding: 14, display: "flex", alignItems: "center", gap: 12 }}>
              <CircleAlert size={26} color={C.red} />
              <span style={{ flex: 1, fontSize: 14, fontWeight: 500, color: C.redInk }}>{r.label}</span>
              <span style={{ fontSize: 20, fontWeight: 600, color: C.red }}>{r.coin_value}</span>
            </div>
          ))}
        </div>
      </>}
    </div>
  );
}

// ---------------- AUCTION (student view) ----------------
function AuctionView({ student, refresh }) {
  const [data, setData] = useState(null);
  const [openProduct, setOpenProduct] = useState(null);

  const load = async () => { const d = await api.loadAuction(student.id); setData(d); return d; };
  useEffect(() => { load(); }, [student.id]);

  if (!data) return <div style={{ padding: 20 }}><Empty msg="Loading…" /></div>;

  if (openProduct) {
    const p = data.products.find((x) => x.id === openProduct);
    if (!p) { setOpenProduct(null); return null; }
    return <AuctionProduct product={p} data={data} student={student} reload={load} back={() => setOpenProduct(null)} />;
  }

  const likeCount = (pid) => data.likes.filter((l) => l.product_id === pid).length;
  const commentCount = (pid) => data.comments.filter((c) => c.product_id === pid).length;
  const dateStr = data.settings.auction_date ? fmtDate(data.settings.auction_date) : null;

  return (
    <div style={{ padding: 20 }}>
      <div style={{ textAlign: "center", marginBottom: 4 }}><div style={{ fontSize: 18, fontWeight: 500 }}>Auction</div><div style={{ fontSize: 12, color: C.muted }}>Win prizes with your coins</div></div>
      {dateStr && <div style={{ ...glassCard, padding: "12px 16px", margin: "14px 0", background: C.amberBg, border: `1px solid ${C.amber}`, display: "flex", alignItems: "center", gap: 10 }}>
        <Calendar size={20} color={C.amberInk2} />
        <div><div style={{ fontSize: 11, color: C.amberInk }}>Next auction</div><div style={{ fontSize: 15, fontWeight: 600, color: C.amberInk2 }}>{dateStr}</div></div>
      </div>}
      {data.settings.note && <div style={{ fontSize: 13, color: C.ink2, marginBottom: 12, textAlign: "center" }}>{data.settings.note}</div>}
      <div style={{ ...glassCard, overflow: "hidden" }}>
        {data.products.length === 0 && <Empty msg="No products yet — check back soon!" />}
        {data.products.map((p, i) => {
          const liked = data.myLikes.includes(p.id);
          return (
            <div key={p.id} onClick={() => setOpenProduct(p.id)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderBottom: i < data.products.length - 1 ? `0.5px solid ${C.line}` : "none", cursor: "pointer" }}>
              <div style={{ width: 46, height: 46, borderRadius: 12, background: C.purpleBg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Gift size={24} color={C.purpleInk} /></div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{p.name}</div>
                <div style={{ display: "flex", gap: 12, fontSize: 12, color: C.muted, marginTop: 3, alignItems: "center" }}>
                  <span style={{ color: C.amberInk }}>from {p.start_coins} coins</span>
                  <span style={{ color: liked ? C.pinkInk : C.muted, display: "flex", alignItems: "center", gap: 3 }}><Heart size={13} fill={liked ? C.pinkInk : "none"} /> {likeCount(p.id)}</span>
                  <span style={{ display: "flex", alignItems: "center", gap: 3 }}><MessageCircle size={13} /> {commentCount(p.id)}</span>
                </div>
              </div>
              <ChevronRight size={20} color={C.muted} />
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 11, color: C.muted, marginTop: 14, textAlign: "center", lineHeight: 1.5 }}>Bidding happens in person at the center on auction day. Like the prizes you want!</div>
    </div>
  );
}

function AuctionProduct({ product, data, student, reload, back }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const liked = data.myLikes.includes(product.id);
  const likeCount = data.likes.filter((l) => l.product_id === product.id).length;
  const comments = data.comments.filter((c) => c.product_id === product.id);
  const nameOf = (sid) => data._students?.find?.((s) => s.id === sid)?.name || "Student";

  const toggleLike = async () => { await api.toggleAuctionLike(product.id, student.id, liked); await reload(); };
  const send = async () => { if (!text.trim()) return; setBusy(true); await api.addAuctionComment(product.id, student.id, text.trim()); setText(""); setBusy(false); await reload(); };

  return (
    <div style={{ padding: 20 }}>
      <button onClick={back} style={{ ...linkBtn, marginBottom: 14 }}><ChevronLeft size={16} /> Auction</button>
      <div style={{ width: "100%", height: 140, borderRadius: 16, background: C.purpleBg, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}><Gift size={54} color={C.purpleInk} /></div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 18, fontWeight: 500 }}>{product.name}</div>
        <Pill bg={C.amberBg} ink={C.amberInk}>from {product.start_coins} coins</Pill>
      </div>
      {product.description && <div style={{ fontSize: 14, color: C.ink2, marginTop: 8, lineHeight: 1.6 }}>{product.description}</div>}
      <div style={{ display: "flex", gap: 10, margin: "16px 0" }}>
        <button onClick={toggleLike} style={{ ...ghostBtn, flex: 1, background: liked ? C.pinkBg : C.card, color: liked ? C.pinkInk : C.ink2, border: `0.5px solid ${liked ? "#EBC0CF" : C.lineStrong}` }}><Heart size={17} fill={liked ? C.pinkInk : "none"} /> {liked ? "Liked" : "Like"} · {likeCount}</button>
      </div>
      <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 8 }}>Comments ({comments.length})</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a comment…" style={{ ...inputStyle, flex: 1 }} />
        <button disabled={!text.trim() || busy} onClick={send} style={{ ...solidBtnSm, opacity: text.trim() && !busy ? 1 : 0.4 }}><Send size={15} /></button>
      </div>
      <div style={{ ...glassCard, overflow: "hidden" }}>
        {comments.length === 0 && <Empty msg="No comments yet. Be the first!" />}
        {comments.map((c, i) => { const mine = c.student_id === student.id;
          return <div key={c.id} style={{ padding: "10px 14px", borderBottom: i < comments.length - 1 ? `0.5px solid ${C.line}` : "none" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ fontSize: 12, fontWeight: 500, color: mine ? C.accentInk : C.ink }}>{mine ? "You" : "Student"}</span><span style={{ fontSize: 11, color: C.muted }}>{fmtWhen(c.created_at)}</span></div>
            <div style={{ fontSize: 14, marginTop: 2 }}>{c.text}</div>
          </div>;
        })}
      </div>
    </div>
  );
}

function CoinHistory({ student, ledger, back }) {
  const earned = ledger.filter((l) => l.amount > 0).reduce((a, l) => a + l.amount, 0);
  const lost = ledger.filter((l) => l.amount < 0).reduce((a, l) => a + Math.abs(l.amount), 0);
  return (
    <div style={{ padding: 20 }}>
      <button onClick={back} style={{ ...linkBtn, marginBottom: 14 }}><ChevronLeft size={16} /> Back</button>
      <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 2 }}>Coin history</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 14 }}>Every coin you've earned or lost, and why.</div>
      <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
        <Stat label="Balance" value={student.balance} />
        <Stat label="Earned" value={"+" + earned} tone={C.green} />
        <Stat label="Lost" value={"−" + lost} tone={lost ? C.red : C.ink2} />
      </div>
      <div style={{ ...glassCard, overflow: "hidden" }}>
        {ledger.length === 0 && <Empty msg="No coins yet — earn your first!" />}
        {ledger.map((l, i) => (
          <div key={l.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderBottom: i < ledger.length - 1 ? `0.5px solid ${C.line}` : "none" }}>
            <div><div style={{ fontSize: 14 }}>{l.reason}</div>{l.note && <div style={{ fontSize: 11, color: C.muted }}>{l.note}</div>}<div style={{ fontSize: 11, color: C.muted }}>{fmtWhen(l.created_at)}</div></div>
            <span style={{ fontWeight: 600, fontSize: 15, color: l.amount >= 0 ? C.green : C.red }}>{l.amount >= 0 ? "+" : "−"}{Math.abs(l.amount)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StudentAttendance({ student, db, back }) {
  const recs = db.attendance.filter((a) => a.group_id === student.group_id).map((a) => ({ date: a.date, present: !(a.absent_ids || []).includes(student.id) }));
  const attended = recs.filter((r) => r.present).length;
  const rate = recs.length ? Math.round((attended / recs.length) * 100) : 0;
  return (
    <div style={{ padding: 20 }}>
      <button onClick={back} style={{ ...linkBtn, marginBottom: 14 }}><ChevronLeft size={16} /> Back</button>
      <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 2 }}>My attendance</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 14 }}>Your record for {db.groups.find((g) => g.id === student.group_id)?.name}.</div>
      <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
        <Stat label="Attendance rate" value={rate + "%"} tone={rate >= 80 ? C.green : C.ink} />
        <Stat label="Present / total" value={`${attended}/${recs.length}`} />
      </div>
      <div style={{ ...glassCard, overflow: "hidden" }}>
        {recs.length === 0 && <Empty msg="No attendance recorded yet." />}
        {recs.map((r, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", borderBottom: i < recs.length - 1 ? `0.5px solid ${C.line}` : "none" }}>
            {r.present ? <CircleCheck size={20} color={C.green} /> : <CircleAlert size={20} color={C.red} />}
            <span style={{ flex: 1, fontSize: 14 }}>{fmtDate(r.date)}</span>
            <span style={{ fontSize: 13, fontWeight: 500, color: r.present ? C.green : C.red }}>{r.present ? "Present" : "Absent"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- ADMIN ----------------
function AdminApp({ db, identity, refresh, setViewAsStudent }) {
  const [tab, setTab] = useState("aAward");
  const me = identity.member;
  const pending = db.applications.length;
  return (
    <>
      <div style={{ padding: "14px 0 6px" }}>
        <div style={{ fontWeight: 500, fontSize: 15, padding: "0 18px 8px" }}>Premier · {roleLabel(identity.role)}</div>
        <div style={{ display: "flex", gap: 8, overflowX: "auto", padding: "0 18px 4px", WebkitOverflowScrolling: "touch" }}>
          {[
            ["aAttend", "Attendance", ClipboardCheck],
            ["aQuiz", "Quiz", BookOpen],
            ["aAuction", "Auction", Gift],
            ["aEarn", "Earn", Coins],
            ["aAwards", "Awards", Award],
            ...(identity.role !== "teacher" ? [["aPeople", "People", UserPlus], ["aSend", "Send", Send]] : []),
          ].map(([k, label, Icon]) => {
            const on = tab === k;
            return <button key={k} onClick={() => setTab(k)} style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, fontFamily: "inherit", cursor: "pointer", border: `0.5px solid ${on ? C.accent : C.line}`, background: on ? C.accentBg : C.card, color: on ? C.accentInk : C.ink2, borderRadius: 20, padding: "7px 13px" }}><Icon size={15} /> {label}</button>;
          })}
        </div>
      </div>
      <div style={{ minHeight: 460 }}>
        {tab === "aAward" && <AdminAward db={db} me={me} refresh={refresh} />}
        {tab === "aPay" && <AdminPayments db={db} me={me} refresh={refresh} />}
        {tab === "aIncome" && <AdminIncome db={db} />}
        {tab === "aGroups" && <AdminGroups db={db} refresh={refresh} setViewAsStudent={setViewAsStudent} />}
        {tab === "aRequests" && <AdminRequests db={db} refresh={refresh} />}
        {tab === "aPeople" && <AdminPeople db={db} refresh={refresh} />}
        {tab === "aAttend" && <AdminAttendance db={db} me={me} refresh={refresh} />}
        {tab === "aQuiz" && <AdminQuiz />}
        {tab === "aAuction" && <AdminAuction student={me} />}
        {tab === "aEarn" && <AdminEarnReasons db={db} refresh={refresh} />}
        {tab === "aAwards" && <AdminAwards db={db} me={me} refresh={refresh} />}
        {tab === "aSend" && <AdminBroadcast />}
      </div>
      <BottomNav tab={["aPeople", "aAttend", "aQuiz", "aAuction", "aEarn", "aAwards", "aSend"].includes(tab) ? "" : tab} setTab={setTab} items={[
        ["aAward", "Award", Coins], ["aPay", "Pay", Wallet], ["aIncome", "Income", BarChart3], ["aGroups", "Groups", Users], ["aRequests", pending ? `Joins (${pending})` : "Joins", Bell],
      ]} />
    </>
  );
}

function AdminAward({ db, me, refresh }) {
  const [groupId, setGroupId] = useState(db.groups[0]?.id || "");
  const [sel, setSel] = useState({});
  const [reason, setReason] = useState(db.reasons[0] || "");
  const [customReason, setCustomReason] = useState("");
  const [amount, setAmount] = useState(2);
  const [note, setNote] = useState("");
  const [dock, setDock] = useState(false);
  const [toast, setToast] = useState("");
  const [addingReason, setAddingReason] = useState(false);
  const [newReason, setNewReason] = useState("");
  const [busy, setBusy] = useState(false);

  const roster = db.students.filter((s) => s.group_id === groupId);
  const selectedIds = Object.keys(sel).filter((k) => sel[k]);
  const finalReason = reason === "__custom" ? customReason : reason;
  const signed = dock ? -Math.abs(Number(amount) || 0) : Math.abs(Number(amount) || 0);
  const allOn = roster.length > 0 && roster.every((s) => sel[s.id]);

  const award = async () => {
    setBusy(true);
    await api.awardCoins(selectedIds, signed, finalReason, note, me?.id);
    setToast(`${signed >= 0 ? "Gave" : "Docked"} ${Math.abs(signed)} ${signed >= 0 ? "to" : "from"} ${selectedIds.length} student${selectedIds.length > 1 ? "s" : ""}`);
    setSel({}); setNote(""); setBusy(false);
    await refresh();
    setTimeout(() => setToast(""), 2600);
  };
  const addR = async () => { if (!newReason.trim()) return; await api.addReason(newReason.trim()); setReason(newReason.trim()); setNewReason(""); setAddingReason(false); await refresh(); };

  return (
    <div style={{ padding: 20 }}>
      <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 2 }}>Award coins</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 14 }}>Bulk within one group — tick students, set reason and amount.</div>
      <Label>Group</Label>
      <Select value={groupId} onChange={(v) => { setGroupId(v); setSel({}); }} opts={db.groups.map((g) => [g.id, `${g.name} · ${g.branch}`])} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "6px 0" }}>
        <span style={{ fontSize: 12, color: C.muted }}>{selectedIds.length} of {roster.length} selected</span>
        <button onClick={() => { const n = {}; if (!allOn) roster.forEach((s) => (n[s.id] = true)); setSel(n); }} style={{ ...linkBtn, fontSize: 12 }}>{allOn ? "Clear all" : "Select all"}</button>
      </div>
      <div style={{ ...glassCard, overflow: "hidden", marginBottom: 14 }}>
        {roster.map((s, i) => (
          <div key={s.id} onClick={() => setSel((x) => ({ ...x, [s.id]: !x[s.id] }))} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", borderBottom: i < roster.length - 1 ? `0.5px solid ${C.line}` : "none", background: sel[s.id] ? C.accentBg : "transparent", cursor: "pointer" }}>
            {sel[s.id] ? <SquareCheck size={20} color={C.accent} /> : <Square size={20} color={C.muted} />}
            <span style={{ flex: 1, fontSize: 14 }}>{s.name}</span><span style={{ fontSize: 12, color: C.muted }}>{s.balance}</span>
          </div>
        ))}
        {roster.length === 0 && <Empty msg="No students in this group." />}
      </div>
      <Label>Reason</Label>
      <Select value={reason} onChange={setReason} opts={[...db.reasons.map((r) => [r, r]), ["__custom", "✎ Type a one-off reason…"]]} />
      {reason === "__custom" && <input placeholder="One-off reason" value={customReason} onChange={(e) => setCustomReason(e.target.value)} style={{ ...inputStyle, marginTop: 8 }} />}
      {!addingReason ? <button onClick={() => setAddingReason(true)} style={{ ...linkBtn, fontSize: 12, margin: "8px 0 14px" }}><Plus size={13} /> Add a saved reason</button>
        : <div style={{ display: "flex", gap: 8, margin: "8px 0 14px" }}><input placeholder="New saved reason" value={newReason} onChange={(e) => setNewReason(e.target.value)} style={{ ...inputStyle, flex: 1 }} /><button onClick={addR} style={solidBtnSm}>Save</button><button onClick={() => setAddingReason(false)} style={ghostBtnSm}><X size={16} /></button></div>}
      <div style={{ marginBottom: 14 }}>
        <Label>Coins</Label>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button onClick={() => setAmount((a) => Math.max(1, (Number(a) || 0) - 1))} style={stepBtn}><Minus size={14} /></button>
          <input
            type="text" inputMode="numeric" value={amount}
            onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); setAmount(v === "" ? "" : Math.min(9999, Number(v))); }}
            onBlur={() => { if (!amount || Number(amount) < 1) setAmount(1); }}
            style={{ ...inputStyle, width: 90, textAlign: "center", fontSize: 16, fontWeight: 600 }}
          />
          <button onClick={() => setAmount((a) => (Number(a) || 0) + 1)} style={stepBtn}><Plus size={14} /></button>
          <div style={{ display: "flex", gap: 6, flex: 1, justifyContent: "flex-end" }}>
            {[10, 50, 100, 200].map((v) => (
              <button key={v} onClick={() => setAmount(v)} style={{ border: `0.5px solid ${Number(amount) === v ? C.accent : C.lineStrong}`, background: Number(amount) === v ? C.accentBg : C.card, color: Number(amount) === v ? C.accentInk : C.ink2, borderRadius: 8, padding: "6px 10px", fontSize: 13, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>{v}</button>
            ))}
          </div>
        </div>
        <div style={{ marginTop: 10 }}><Label>Note (optional)</Label><input placeholder="e.g. answered actively" value={note} onChange={(e) => setNote(e.target.value)} style={inputStyle} /></div>
      </div>
      <label onClick={() => setDock((d) => !d)} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, cursor: "pointer", fontSize: 13, color: dock ? C.redInk : C.ink2 }}>{dock ? <SquareCheck size={18} color={C.red} /> : <Square size={18} color={C.muted} />}Dock coins instead of giving (e.g. absent)</label>
      <button disabled={!selectedIds.length || !finalReason || !Number(amount) || busy} onClick={award} style={{ ...solidBtn, background: dock ? C.red : C.ink, opacity: selectedIds.length && finalReason && Number(amount) && !busy ? 1 : 0.4 }}>{busy ? "Saving…" : `${dock ? "Dock" : "Give"} ${amount || 0} ${selectedIds.length ? `${dock ? "from" : "to"} ${selectedIds.length}` : ""}`}</button>
      {toast && <Toast>{toast}</Toast>}
    </div>
  );
}

function AdminPayments({ db, me, refresh }) {
  const [groupId, setGroupId] = useState(db.groups[0]?.id || "");
  const [cycle, setCycle] = useState(db.cycle);
  const [editFee, setEditFee] = useState(false);
  const [feeVal, setFeeVal] = useState(""); const [dueVal, setDueVal] = useState("");
  const [toast, setToast] = useState(""); const [busy, setBusy] = useState("");
  const group = db.groups.find((g) => g.id === groupId);
  const roster = db.students.filter((s) => s.group_id === groupId);
  const paidSet = new Set(db.payments.filter((p) => p.cycle === cycle).map((p) => p.student_id));
  const paidCount = roster.filter((s) => paidSet.has(s.id)).length;
  const isCurrentCycle = cycle === db.cycle;

  // recent cycles: current + previous 11 months
  const cycleOpts = (() => {
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const now = new Date();
    const out = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push(`${months[d.getMonth()]} ${d.getFullYear()}`);
    }
    return out;
  })();

  const saveFee = async () => { await api.updateGroupFee(groupId, Number(feeVal) || 0, Number(dueVal) || 1); setEditFee(false); await refresh(); };
  const mark = async (s) => { setBusy(s.id); await api.registerPayment(s, group, cycle, me?.id); setToast(`${s.name.split(" ")[0]} paid · ${cycle} · +${group.payment_coin}`); setBusy(""); await refresh(); setTimeout(() => setToast(""), 2200); };
  const undo = async (s) => { setBusy(s.id); await api.undoPayment(s.id, cycle); setBusy(""); await refresh(); };
  const dock = async (s) => { setBusy(s.id); await api.awardCoins([s.id], -LATE_FEE, "Late payment", cycle, me?.id); setToast(`${s.name.split(" ")[0]} · −${LATE_FEE} late fee`); setBusy(""); await refresh(); setTimeout(() => setToast(""), 2200); };

  // how many times this student was already docked for late payment this cycle
  const dockCount = (sid) => db.ledger.filter((l) => l.student_id === sid && l.reason === "Late payment" && l.note === cycle).length;
  const today = new Date().getDate();
  const overdue = group && isCurrentCycle ? today > group.due_day : false;

  return (
    <div style={{ padding: 20 }}>
      <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 2 }}>Payments</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 14 }}>Registering a payment auto-gives the coin.</div>
      <Label>Group</Label>
      <Select value={groupId} onChange={(v) => { setGroupId(v); setEditFee(false); }} opts={db.groups.map((g) => [g.id, `${g.name} · ${g.branch}`])} />
      <div style={{ marginTop: 10 }}><Label>Paying for month</Label>
        <Select value={cycle} onChange={setCycle} opts={cycleOpts.map((c) => [c, c === db.cycle ? `${c} (current)` : c])} />
      </div>
      {!isCurrentCycle && <div style={{ fontSize: 12, color: C.amberInk2, background: C.amberBg, border: `0.5px solid ${C.amber}`, padding: "8px 12px", borderRadius: 10, margin: "10px 0" }}>⚠️ Recording a <b>back-payment</b> for {cycle} — not the current month.</div>}
      {group && <div style={{ ...glassCard, padding: "14px 16px", margin: "12px 0" }}>
        {!editFee ? <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><div><div style={{ fontSize: 12, color: C.muted }}>Fee · due day</div><div style={{ fontSize: 15, fontWeight: 500 }}>{fmtSom(group.fee)} · <Calendar size={13} style={{ verticalAlign: -2 }} /> {ordinal(group.due_day)}</div></div><button onClick={() => { setFeeVal(String(group.fee)); setDueVal(String(group.due_day)); setEditFee(true); }} style={ghostBtnSm}><Pencil size={14} color={C.ink2} /></button></div>
          : <div><div style={{ display: "flex", gap: 8 }}><div style={{ flex: 2 }}><Label>Fee (so'm)</Label><input value={feeVal} onChange={(e) => setFeeVal(e.target.value.replace(/\D/g, ""))} style={inputStyle} /></div><div style={{ flex: 1 }}><Label>Due day</Label><input value={dueVal} onChange={(e) => setDueVal(e.target.value.replace(/\D/g, ""))} style={inputStyle} /></div></div><div style={{ display: "flex", gap: 8, marginTop: 10 }}><button onClick={saveFee} style={{ ...solidBtn, flex: 1 }}>Save</button><button onClick={() => setEditFee(false)} style={{ ...ghostBtn, flex: 1 }}>Cancel</button></div></div>}
      </div>}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}><span style={{ fontSize: 13, color: C.ink2 }}><b>{paidCount}</b> / {roster.length} paid</span>{overdue && <span style={{ fontSize: 11, color: C.red, background: C.redBg, padding: "3px 8px", borderRadius: 12 }}>Past due day ({ordinal(group.due_day)})</span>}</div>
      <div style={{ ...glassCard, overflow: "hidden" }}>
        {roster.map((s, i) => { const paid = paidSet.has(s.id); const docks = dockCount(s.id);
          return <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", borderBottom: i < roster.length - 1 ? `0.5px solid ${C.line}` : "none" }}>
            {paid ? <CircleCheck size={20} color={C.green} /> : <CircleAlert size={20} color={C.muted} />}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14 }}>{s.name}</div>
              <div style={{ fontSize: 11, color: paid ? C.green : C.muted }}>{paid ? "Paid" : docks > 0 ? `Not paid · −${docks * LATE_FEE} late fees` : "Not paid yet"}</div>
            </div>
            {paid
              ? <button onClick={() => undo(s)} disabled={busy === s.id} style={ghostBtnSm}>Undo</button>
              : <div style={{ display: "flex", gap: 6 }}>
                  <button onClick={() => dock(s)} disabled={busy === s.id} style={{ ...ghostBtnSm, color: C.red, border: `0.5px solid ${C.redBorder || "#EBC0CF"}` }} title="Dock late fee">{busy === s.id ? "…" : `−${LATE_FEE}`}</button>
                  <button onClick={() => mark(s)} disabled={busy === s.id} style={solidBtnSm}>{busy === s.id ? "…" : "Mark paid"}</button>
                </div>}
          </div>;
        })}
        {roster.length === 0 && <Empty msg="No students in this group." />}
      </div>
      {toast && <Toast>{toast}</Toast>}
    </div>
  );
}

function AdminIncome({ db }) {
  const [view, setView] = useState("overview");
  const cur = useMemo(() => {
    const rows = db.students.map((s) => { const g = db.groups.find((x) => x.id === s.group_id); return { fee: g ? g.fee : 0, branch: g ? g.branch : "—", paid: db.payments.some((p) => p.student_id === s.id && p.cycle === db.cycle) }; });
    const expected = rows.reduce((a, b) => a + b.fee, 0), collected = rows.filter((b) => b.paid).reduce((a, b) => a + b.fee, 0), paidCount = rows.filter((b) => b.paid).length;
    const branches = {}; rows.forEach((b) => { branches[b.branch] = branches[b.branch] || { expected: 0, collected: 0 }; branches[b.branch].expected += b.fee; if (b.paid) branches[b.branch].collected += b.fee; });
    return { expected, collected, outstanding: expected - collected, paidCount, total: rows.length, branches };
  }, [db]);
  const rate = cur.total ? Math.round((cur.paidCount / cur.total) * 100) : 0;
  const series = [...db.history.map((h) => ({ cycle: h.cycle, collected: h.collected, expected: h.expected })), { cycle: db.cycle, collected: cur.collected, expected: cur.expected }];
  const maxBar = Math.max(...series.map((m) => m.expected), 1);
  return (
    <div style={{ padding: 20 }}>
      <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 2 }}>Income</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 12 }}>Calculated automatically from registered payments.</div>
      <div style={{ display: "flex", gap: 6, background: "#EDECE6", padding: 3, borderRadius: 10, marginBottom: 16 }}>{[["overview", "Overview"], ["history", "Payment history"]].map(([k, l]) => <button key={k} onClick={() => setView(k)} style={{ flex: 1, border: "none", borderRadius: 8, padding: "8px 0", cursor: "pointer", fontSize: 13, fontWeight: 500, background: view === k ? C.card : "transparent", color: view === k ? C.ink : C.ink2 }}>{l}</button>)}</div>
      {view === "history" ? <PaymentHistory db={db} /> : <>
        <div style={{ fontSize: 12, color: C.muted, marginBottom: 8 }}>{db.cycle}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}><Stat label="Collected" value={fmtSomShort(cur.collected)} tone={C.green} /><Stat label="Outstanding" value={fmtSomShort(cur.outstanding)} tone={C.muted} /></div>
        <div style={{ ...glassCard, padding: "14px 16px", marginBottom: 6 }}><div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 8 }}><span style={{ color: C.ink2 }}>Expected total</span><span style={{ fontWeight: 500 }}>{fmtSom(cur.expected)}</span></div><div style={{ height: 8, background: C.line, borderRadius: 6, overflow: "hidden" }}><div style={{ width: `${cur.expected ? (cur.collected / cur.expected) * 100 : 0}%`, height: "100%", background: C.green }} /></div><div style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>{cur.paidCount}/{cur.total} paid · {rate}%</div></div>
        <div style={{ fontSize: 12, color: C.muted, margin: "16px 0 8px" }}>By branch</div>
        {Object.entries(cur.branches).map(([b, v]) => <div key={b} style={{ ...glassCard, padding: "12px 16px", marginBottom: 8, display: "flex", alignItems: "center", gap: 10 }}><Building size={18} color={C.muted} /><div style={{ flex: 1 }}><div style={{ fontSize: 14 }}>{b}</div><div style={{ fontSize: 12, color: C.muted }}>{fmtSomShort(v.collected)} of {fmtSomShort(v.expected)}</div></div><span style={{ fontSize: 13, fontWeight: 500, color: v.collected >= v.expected ? C.green : C.ink2 }}>{v.expected ? Math.round((v.collected / v.expected) * 100) : 0}%</span></div>)}
        <div style={{ fontSize: 12, color: C.muted, margin: "18px 0 10px", display: "flex", alignItems: "center", gap: 6 }}><TrendingUp size={14} /> Month by month</div>
        <div style={{ ...glassCard, padding: "16px 16px 12px" }}>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, height: 130 }}>{series.map((m, i) => { const isCur = i === series.length - 1; const eH = Math.round((m.expected / maxBar) * 100), cH = Math.round((m.collected / maxBar) * 100);
            return <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}><div style={{ fontSize: 11, fontWeight: 500, marginBottom: 4 }}>{fmtSomShort(m.collected)}</div><div style={{ width: 34, height: `${eH}%`, background: C.line, borderRadius: "5px 5px 0 0", display: "flex", alignItems: "flex-end" }}><div style={{ width: "100%", height: `${eH ? (cH / eH) * 100 : 0}%`, background: isCur ? C.green : "#8FCBB4", borderRadius: "5px 5px 0 0" }} /></div></div>;
          })}</div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 8 }}>{series.map((m, i) => <div key={i} style={{ flex: 1, textAlign: "center", fontSize: 10, color: i === series.length - 1 ? C.ink : C.muted }}>{m.cycle.split(" ")[0]}</div>)}</div>
        </div>
        <div style={{ fontSize: 11, color: C.muted, marginTop: 14, lineHeight: 1.5 }}>Expected figures are projections from current students and fees — a planning estimate, not confirmed income.</div>
      </>}
    </div>
  );
}

function PaymentHistory({ db }) {
  const [group, setGroup] = useState("all");
  const rows = db.payments.filter((p) => group === "all" || db.students.find((s) => s.id === p.student_id)?.group_id === group).slice().sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  const total = rows.reduce((a, p) => a + p.amount, 0);
  return (
    <div>
      <Select value={group} onChange={setGroup} opts={[["all", "All groups"], ...db.groups.map((g) => [g.id, g.name])]} />
      <div style={{ ...glassCard, padding: "14px 16px", margin: "12px 0", display: "flex", justifyContent: "space-between", alignItems: "center" }}><div><div style={{ fontSize: 12, color: C.muted }}>Total collected</div><div style={{ fontSize: 20, fontWeight: 600, color: C.green }}>{fmtSom(total)}</div></div><div style={{ fontSize: 12, color: C.muted }}>{rows.length} payment{rows.length !== 1 ? "s" : ""}</div></div>
      <div style={{ ...glassCard, overflow: "hidden" }}>
        {rows.length === 0 && <Empty msg="No payments yet." />}
        {rows.map((p, i) => { const s = db.students.find((x) => x.id === p.student_id); const g = db.groups.find((x) => x.id === s?.group_id);
          return <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", borderBottom: i < rows.length - 1 ? `0.5px solid ${C.line}` : "none" }}><div style={{ flex: 1 }}><div style={{ fontSize: 14 }}>{s ? s.name : "—"}</div><div style={{ fontSize: 11, color: C.muted }}>{g?.name} · {fmtWhen(p.created_at)}</div></div><span style={{ fontSize: 14, fontWeight: 500, color: C.green }}>{fmtSomShort(p.amount)}</span></div>;
        })}
      </div>
    </div>
  );
}

function AdminGroups({ db, refresh, setViewAsStudent }) {
  const [adding, setAdding] = useState(false);
  const [gName, setGName] = useState(""); const [gBranch, setGBranch] = useState("Yangiariq");
  const [open, setOpen] = useState(null);
  const [transferring, setTransferring] = useState(null); // student id being moved
  const [busy, setBusy] = useState(false);
  const totalStudents = db.students.length;
  const byBranch = {}; db.students.forEach((s) => { const b = db.groups.find((g) => g.id === s.group_id)?.branch || "—"; byBranch[b] = (byBranch[b] || 0) + 1; });
  const create = async () => { if (!gName.trim()) return; await api.createGroup({ name: gName.trim(), branch: gBranch }); setGName(""); setAdding(false); await refresh(); };
  const rm = async (sid) => { await api.removeStudent(sid); await refresh(); };
  const doTransfer = async (sid, newGid) => { setBusy(true); await api.transferStudent(sid, newGid); setBusy(false); setTransferring(null); await refresh(); };
  return (
    <div style={{ padding: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}><div style={{ fontSize: 16, fontWeight: 500 }}>Groups</div><button onClick={() => setAdding((a) => !a)} style={solidBtnSm}><Plus size={15} /> New group</button></div>
      <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
        <div style={{ flex: 1, ...glassCard, padding: "14px 16px" }}><div style={{ fontSize: 12, color: C.muted }}>Total students</div><div style={{ fontSize: 24, fontWeight: 600 }}>{totalStudents}</div><div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{Object.entries(byBranch).map(([b, n]) => `${b}: ${n}`).join(" · ")}</div></div>
        <div style={{ flex: 1, ...glassCard, padding: "14px 16px" }}><div style={{ fontSize: 12, color: C.muted }}>Groups</div><div style={{ fontSize: 24, fontWeight: 600 }}>{db.groups.length}</div></div>
      </div>
      {adding && <div style={{ ...glassCard, padding: 14, marginBottom: 12 }}><input placeholder="Group name" value={gName} onChange={(e) => setGName(e.target.value)} style={inputStyle} /><div style={{ margin: "8px 0" }}><Select value={gBranch} onChange={setGBranch} opts={[["Yangiariq", "Yangiariq"], ["Chiqirchi", "Chiqirchi"]]} /></div><button onClick={create} style={solidBtn}>Create group</button></div>}
      {db.groups.map((g) => { const roster = db.students.filter((s) => s.group_id === g.id); const isOpen = open === g.id;
        return <div key={g.id} style={{ ...glassCard, marginBottom: 10, overflow: "hidden" }}><div onClick={() => setOpen(isOpen ? null : g.id)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 16px", cursor: "pointer" }}><div><div style={{ fontSize: 15, fontWeight: 500 }}>{g.name}</div><div style={{ fontSize: 12, color: C.muted }}>{g.branch} · {roster.length} students</div></div><ChevronDown size={18} color={C.muted} style={{ transform: isOpen ? "rotate(180deg)" : "none" }} /></div>
          {isOpen && <div style={{ borderTop: `0.5px solid ${C.line}` }}>{roster.map((s) => <div key={s.id} style={{ borderBottom: `0.5px solid ${C.line}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px" }}><div style={{ width: 28, height: 28, borderRadius: "50%", background: "#E4E6E9", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: C.ink2 }}>{initials(s.name)}</div><span style={{ flex: 1, fontSize: 14 }}>{s.name}</span><span style={{ fontSize: 12, color: C.muted, marginRight: 4 }}>{s.balance}</span>
              {setViewAsStudent && <button onClick={() => setViewAsStudent({ id: s.id, name: s.name })} style={ghostBtnSm} title="View as this student"><Eye size={15} color={C.ink2} /></button>}
              <button onClick={() => setTransferring(transferring === s.id ? null : s.id)} style={ghostBtnSm} title="Transfer to another group"><ArrowRight size={15} color={C.accentInk} /></button>
              <button onClick={() => rm(s.id)} style={ghostBtnSm}><X size={15} color={C.red} /></button></div>
            {transferring === s.id && <div style={{ padding: "0 16px 12px 54px" }}>
              <div style={{ fontSize: 12, color: C.muted, marginBottom: 6 }}>Move {s.name.split(" ")[0]} to:</div>
              <div style={{ ...glassCard, overflow: "hidden" }}>{db.groups.filter((tg) => tg.id !== g.id).map((tg, ti, arr) => (
                <div key={tg.id} onClick={() => !busy && doTransfer(s.id, tg.id)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderBottom: ti < arr.length - 1 ? `0.5px solid ${C.line}` : "none", cursor: "pointer" }}>
                  <Users size={15} color={C.accentInk} /><span style={{ fontSize: 13, flex: 1 }}>{tg.name}</span><span style={{ fontSize: 11, color: C.muted }}>{tg.branch}</span>
                </div>
              ))}{db.groups.length < 2 && <Empty msg="No other group to move to." />}</div>
              <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>Coins & history stay the same.</div>
            </div>}
          </div>)}{roster.length === 0 && <Empty msg="No students yet." />}</div>}
        </div>;
      })}
    </div>
  );
}

function AdminRequests({ db, refresh }) {
  const [busy, setBusy] = useState("");
  const approve = async (ap) => { setBusy(ap.id); await api.approveApplication(ap); setBusy(""); await refresh(); };
  const reject = async (ap) => { setBusy(ap.id); await api.rejectApplication(ap.id); setBusy(""); await refresh(); };
  return (
    <div style={{ padding: 20 }}>
      <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 2 }}>Join requests</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 16 }}>Approve real students · reject anyone you don't recognize.</div>
      {db.applications.length === 0 && <div style={{ ...glassCard, padding: "28px 16px", textAlign: "center", color: C.muted, fontSize: 13 }}><Bell size={26} color={C.muted} style={{ marginBottom: 8 }} /><div>No pending requests.</div></div>}
      {db.applications.map((ap) => { const g = db.groups.find((x) => x.id === ap.group_id);
        return <div key={ap.id} style={{ ...glassCard, padding: 16, marginBottom: 10 }}><div style={{ fontSize: 15, fontWeight: 500 }}>{ap.name}</div><div style={{ fontSize: 13, color: C.ink2 }}>{ap.phone}</div><div style={{ fontSize: 12, color: C.muted, marginBottom: 12 }}>wants to join {g?.name} · {g?.branch}</div><div style={{ display: "flex", gap: 8 }}><button onClick={() => approve(ap)} disabled={busy === ap.id} style={{ ...solidBtn, background: C.green, flex: 1 }}><Check size={16} /> Approve</button><button onClick={() => reject(ap)} disabled={busy === ap.id} style={{ ...ghostBtn, flex: 1 }}><X size={16} /> Reject</button></div></div>;
      })}
    </div>
  );
}

function AdminAttendance({ db, me, refresh }) {
  const today = api.todayISO();
  const [groupId, setGroupId] = useState(db.groups[0]?.id || "");
  const [mode, setMode] = useState("take");
  const roster = db.students.filter((s) => s.group_id === groupId);
  const records = db.attendance.filter((a) => a.group_id === groupId).slice().sort((a, b) => b.date.localeCompare(a.date));
  const todayRec = records.find((r) => r.date === today);
  const [present, setPresent] = useState({});
  const [saved, setSaved] = useState(false); const [busy, setBusy] = useState(false);
  useEffect(() => { const init = {}; roster.forEach((s) => (init[s.id] = todayRec ? !(todayRec.absent_ids || []).includes(s.id) : true)); setPresent(init); }, [groupId, db]);
  const absentCount = roster.filter((s) => !present[s.id]).length;
  const save = async () => { setBusy(true); const absentIds = roster.filter((s) => !present[s.id]).map((s) => s.id); await api.saveAttendance(groupId, today, absentIds, me?.id); setBusy(false); setSaved(true); await refresh(); setTimeout(() => setSaved(false), 2200); };
  return (
    <div style={{ padding: 20 }}>
      <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 2 }}>Attendance</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 14 }}>Everyone's present — untick whoever was absent.</div>
      <Select value={groupId} onChange={setGroupId} opts={db.groups.map((g) => [g.id, `${g.name} · ${g.branch}`])} />
      <div style={{ display: "flex", gap: 6, background: "#EDECE6", padding: 3, borderRadius: 10, margin: "12px 0 16px" }}>{[["take", "Take today"], ["history", "History"]].map(([k, l]) => <button key={k} onClick={() => setMode(k)} style={{ flex: 1, border: "none", borderRadius: 8, padding: "8px 0", cursor: "pointer", fontSize: 13, fontWeight: 500, background: mode === k ? C.card : "transparent", color: mode === k ? C.ink : C.ink2 }}>{l}</button>)}</div>
      {mode === "take" ? <>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}><span style={{ fontSize: 13, color: C.ink2 }}><CalendarCheck size={14} style={{ verticalAlign: -2 }} /> {fmtDate(today)}</span><span style={{ fontSize: 12, color: absentCount ? C.redInk : C.green }}>{roster.length - absentCount} present · {absentCount} absent</span></div>
        {todayRec && <div style={{ fontSize: 11, color: C.warnInk, background: C.warnBg, padding: "6px 10px", borderRadius: 8, marginBottom: 10 }}>Already taken today — saving updates it.</div>}
        <div style={{ ...glassCard, overflow: "hidden", marginBottom: 14 }}>{roster.map((s, i) => <div key={s.id} onClick={() => setPresent((p) => ({ ...p, [s.id]: !p[s.id] }))} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", borderBottom: i < roster.length - 1 ? `0.5px solid ${C.line}` : "none", cursor: "pointer", background: present[s.id] ? "transparent" : C.redBg }}>{present[s.id] ? <CircleCheck size={20} color={C.green} /> : <CircleAlert size={20} color={C.red} />}<span style={{ flex: 1, fontSize: 14 }}>{s.name}</span><span style={{ fontSize: 12, color: present[s.id] ? C.green : C.red }}>{present[s.id] ? "Present" : "Absent"}</span></div>)}{roster.length === 0 && <Empty msg="No students in this group." />}</div>
        <button onClick={save} disabled={busy || !roster.length} style={solidBtn}><ClipboardCheck size={16} /> {busy ? "Saving…" : "Save attendance"}</button>
        {saved && <Toast>Attendance saved</Toast>}
      </> : <>
        {records.length === 0 && <Empty msg="No attendance taken yet." />}
        {records.map((r) => { const names = (r.absent_ids || []).map((id) => db.students.find((s) => s.id === id)?.name.split(" ")[0]).filter(Boolean);
          return <div key={r.id} style={{ ...glassCard, padding: "12px 16px", marginBottom: 10 }}><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: names.length ? 8 : 0 }}><span style={{ fontSize: 14, fontWeight: 500 }}>{fmtDate(r.date)}</span><span style={{ fontSize: 12, color: names.length ? C.redInk : C.green }}>{roster.length - (r.absent_ids || []).length}/{roster.length} present</span></div>{names.length ? <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{names.map((n, i) => <span key={i} style={{ fontSize: 12, background: C.redBg, color: C.redInk, padding: "3px 10px", borderRadius: 20 }}>{n} absent</span>)}</div> : <div style={{ fontSize: 12, color: C.green }}>Full attendance</div>}</div>;
        })}
      </>}
    </div>
  );
}

function AdminPeople({ db, refresh }) {
  const [invited, setInvited] = useState(null);
  const [editGroups, setEditGroups] = useState(null);
  const meta = { owner: { label: "Owner", bg: C.warnBg, ink: C.warnInk, note: "Full access · can't be removed" }, admin: { label: "Admin", bg: C.accentBg, ink: C.accentInk, note: "Full access" }, teacher: { label: "Teacher", bg: C.greenBg, ink: C.greenInk, note: "Their own groups only" } };
  const makeInvite = async (role) => { const code = Math.random().toString(36).slice(2, 8); await api.createInvite(role, code); setInvited({ role, link: `t.me/YourBot?start=invite_${code}` }); };
  const remove = async (id) => { await api.removeTeamMember(id); await refresh(); };
  const toggleGroup = async (m, gid) => { const cur = m.groupIds || []; const next = cur.includes(gid) ? cur.filter((g) => g !== gid) : [...cur, gid]; await api.setTeacherGroups(m.id, next); await refresh(); };
  return (
    <div style={{ padding: 20 }}>
      <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 2 }}>People with access</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 16 }}>Invite by Telegram — their name comes from their account.</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}><button onClick={() => makeInvite("admin")} style={{ ...solidBtn, flex: 1 }}><Plus size={15} /> Invite admin</button><button onClick={() => makeInvite("teacher")} style={{ ...ghostBtn, flex: 1 }}><Plus size={15} /> Invite teacher</button></div>
      {invited && <div style={{ ...glassCard, padding: 16, marginBottom: 16, background: C.accentBg, border: `0.5px solid #BBD8F5` }}><div style={{ fontSize: 13, fontWeight: 500, color: C.accentInk, marginBottom: 6 }}>Invite link for a new {invited.role}</div><div style={{ background: C.card, border: `0.5px solid ${C.line}`, borderRadius: 8, padding: "9px 12px", fontSize: 12, color: C.ink2, wordBreak: "break-all" }}>{invited.link}</div><div style={{ fontSize: 12, color: C.accentInk, marginTop: 8 }}>Send this to them. They open it in Telegram to join.</div></div>}
      {["owner", "admin", "teacher"].map((role) => { const members = db.team.filter((m) => m.role === role); if (!members.length) return null; const rm = meta[role];
        return <div key={role} style={{ marginBottom: 14 }}><div style={{ fontSize: 12, color: C.muted, marginBottom: 8 }}>{rm.label}{members.length > 1 ? "s" : ""} · {rm.note}</div><div style={{ ...glassCard, overflow: "hidden" }}>{members.map((m, i) => <div key={m.id} style={{ borderBottom: i < members.length - 1 ? `0.5px solid ${C.line}` : "none" }}><div style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px" }}><div style={{ width: 32, height: 32, borderRadius: "50%", background: rm.bg, color: rm.ink, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 500, fontSize: 12 }}>{initials(m.name)}</div><div style={{ flex: 1 }}><div style={{ fontSize: 14 }}>{m.name}</div><div style={{ fontSize: 11, color: C.muted }}>{m.handle}</div></div>{role !== "owner" ? <button onClick={() => remove(m.id)} style={ghostBtnSm}><X size={15} color={C.red} /></button> : <ShieldCheck size={18} color={C.warnInk} />}</div>
          {role === "teacher" && <div style={{ padding: "0 14px 12px 56px" }}><div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>{(m.groupIds || []).length === 0 && <span style={{ fontSize: 12, color: C.muted }}>No groups yet</span>}{(m.groupIds || []).map((gid) => <span key={gid} style={{ fontSize: 12, background: C.greenBg, color: C.greenInk, padding: "3px 10px", borderRadius: 20 }}>{db.groups.find((x) => x.id === gid)?.name}</span>)}<button onClick={() => setEditGroups(editGroups === m.id ? null : m.id)} style={{ ...linkBtn, fontSize: 12 }}><Pencil size={12} /> {editGroups === m.id ? "Done" : "Edit"}</button></div>
            {editGroups === m.id && <div style={{ ...glassCard, marginTop: 8, overflow: "hidden" }}>{db.groups.map((g, gi) => { const on = (m.groupIds || []).includes(g.id); return <div key={g.id} onClick={() => toggleGroup(m, g.id)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 12px", borderBottom: gi < db.groups.length - 1 ? `0.5px solid ${C.line}` : "none", cursor: "pointer", background: on ? C.greenBg : "transparent" }}>{on ? <SquareCheck size={17} color={C.green} /> : <Square size={17} color={C.muted} />}<span style={{ fontSize: 13 }}>{g.name}</span><span style={{ fontSize: 11, color: C.muted, marginLeft: "auto" }}>{g.branch}</span></div>; })}</div>}
          </div>}
        </div>)}</div></div>;
      })}
    </div>
  );
}

// ---------------- ADMIN: QUIZ MANAGER ----------------
function AdminQuiz() {
  const [quiz, setQuiz] = useState(null);
  const [stageId, setStageId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [toast, setToast] = useState("");

  const load = async () => { const q = await api.loadQuiz(null); setQuiz(q); return q; };
  useEffect(() => { load(); }, []);

  if (!quiz) return <div style={{ padding: 20 }}><Empty msg="Loading quiz…" /></div>;

  const stages = quiz.stages;
  const rooms = quiz.rooms.filter((r) => r.stage_id === stageId).sort((a, b) => a.number - b.number);
  const questions = quiz.questions.filter((q) => q.room_id === roomId).sort((a, b) => a.sort_order - b.sort_order);
  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2200); };

  return (
    <div style={{ padding: 20 }}>
      <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 2 }}>Earn coin — quiz builder</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 14 }}>Stages → rooms → questions. Students earn 1 coin per correct answer.</div>

      <QuizStages quiz={quiz} stageId={stageId} setStageId={(id) => { setStageId(id); setRoomId(""); }} reload={load} flash={flash} />

      {stageId && <QuizRooms stageId={stageId} rooms={rooms} roomId={roomId} setRoomId={setRoomId} reload={load} flash={flash} />}

      {roomId && <QuizQuestions roomId={roomId} questions={questions} reload={load} flash={flash} />}

      {toast && <Toast>{toast}</Toast>}
    </div>
  );
}

function QuizStages({ quiz, stageId, setStageId, reload, flash }) {
  const [adding, setAdding] = useState(false);
  const [level, setLevel] = useState("Beginner");
  const [title, setTitle] = useState("");
  const levels = ["Beginner", "Elementary", "Pre-Intermediate", "Intermediate", "Upper-Intermediate", "Advanced"];
  const add = async () => {
    if (!title.trim()) return;
    await api.createStage(level, title.trim(), quiz.stages.length);
    setTitle(""); setAdding(false); await reload(); flash("Stage added");
  };
  const del = async (id) => { await api.deleteStage(id); if (stageId === id) setStageId(""); await reload(); flash("Stage deleted"); };
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 500 }}>Stages</span>
        <button onClick={() => setAdding((a) => !a)} style={solidBtnSm}><Plus size={14} /> Stage</button>
      </div>
      {adding && <div style={{ ...glassCard, padding: 12, marginBottom: 10 }}>
        <Label>Level</Label>
        <Select value={level} onChange={setLevel} opts={levels.map((l) => [l, l])} />
        <div style={{ marginTop: 8 }}><Label>Title</Label><input placeholder="e.g. Beginner — Basics" value={title} onChange={(e) => setTitle(e.target.value)} style={inputStyle} /></div>
        <button onClick={add} style={{ ...solidBtn, marginTop: 10 }}>Create stage</button>
      </div>}
      <div style={{ ...glassCard, overflow: "hidden" }}>
        {quiz.stages.length === 0 && <Empty msg="No stages yet. Add your first." />}
        {quiz.stages.sort((a, b) => a.sort_order - b.sort_order).map((s, i, arr) => (
          <div key={s.id} onClick={() => setStageId(s.id)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", borderBottom: i < arr.length - 1 ? `0.5px solid ${C.line}` : "none", cursor: "pointer", background: stageId === s.id ? C.purpleBg : "transparent" }}>
            <div style={{ flex: 1 }}><div style={{ fontSize: 14, color: stageId === s.id ? C.purpleInk : C.ink }}>{s.title}</div><div style={{ fontSize: 11, color: C.muted }}>{s.level} · {quiz.rooms.filter((r) => r.stage_id === s.id).length} rooms</div></div>
            <button onClick={(e) => { e.stopPropagation(); del(s.id); }} style={ghostBtnSm}><Trash2 size={14} color={C.red} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

function QuizRooms({ stageId, rooms, roomId, setRoomId, reload, flash }) {
  const add = async () => {
    const n = rooms.length + 1;
    await api.createRoom(stageId, n, `Room ${n}`, n);
    await reload(); flash("Room added");
  };
  const del = async (id) => { await api.deleteRoom(id); if (roomId === id) setRoomId(""); await reload(); flash("Room deleted"); };
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 500 }}>Rooms</span>
        <button onClick={add} style={solidBtnSm}><Plus size={14} /> Room</button>
      </div>
      <div style={{ ...glassCard, overflow: "hidden" }}>
        {rooms.length === 0 && <Empty msg="No rooms yet. Add up to 10." />}
        {rooms.map((r, i) => (
          <div key={r.id} onClick={() => setRoomId(r.id)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", borderBottom: i < rooms.length - 1 ? `0.5px solid ${C.line}` : "none", cursor: "pointer", background: roomId === r.id ? C.accentBg : "transparent" }}>
            <div style={{ width: 26, height: 26, borderRadius: 8, background: roomId === r.id ? C.accent : "#E4E6E9", color: roomId === r.id ? "#fff" : C.ink2, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 500 }}>{r.number}</div>
            <span style={{ flex: 1, fontSize: 14 }}>{r.title || `Room ${r.number}`}</span>
            <button onClick={(e) => { e.stopPropagation(); del(r.id); }} style={ghostBtnSm}><Trash2 size={14} color={C.red} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

function QuizQuestions({ roomId, questions, reload, flash }) {
  const [mode, setMode] = useState("list");
  const [q, setQ] = useState({ question: "", a: "", b: "", c: "", d: "", correct: "a" });
  const [csv, setCsv] = useState("");
  const [busy, setBusy] = useState(false);

  const addOne = async () => {
    if (!q.question.trim() || !q.a || !q.b || !q.c || !q.d) return;
    setBusy(true);
    await api.createQuestion({ roomId, ...q, sortOrder: questions.length });
    setQ({ question: "", a: "", b: "", c: "", d: "", correct: "a" });
    setBusy(false); await reload(); flash("Question added");
  };
  const del = async (id) => { await api.deleteQuestion(id); await reload(); flash("Deleted"); };

  const importCsv = async () => {
    const rows = parseCsv(csv);
    if (!rows.length) { flash("No valid rows found"); return; }
    setBusy(true);
    try { await api.bulkAddQuestions(roomId, rows); setCsv(""); setMode("list"); await reload(); flash(`Added ${rows.length} questions`); }
    catch (e) { flash("Import failed"); }
    setBusy(false);
  };

  return (
    <div>
      <div style={{ display: "flex", gap: 6, background: "#EDECE6", padding: 3, borderRadius: 10, marginBottom: 12 }}>
        {[["list", `Questions (${questions.length})`], ["add", "Add one"], ["csv", "Bulk paste"]].map(([k, l]) => (
          <button key={k} onClick={() => setMode(k)} style={{ flex: 1, border: "none", borderRadius: 8, padding: "8px 0", cursor: "pointer", fontSize: 12, fontWeight: 500, background: mode === k ? C.card : "transparent", color: mode === k ? C.ink : C.ink2 }}>{l}</button>
        ))}
      </div>

      {mode === "list" && <div style={{ ...glassCard, overflow: "hidden" }}>
        {questions.length === 0 && <Empty msg="No questions yet. Add one or bulk paste." />}
        {questions.map((qq, i) => (
          <div key={qq.id} style={{ padding: "11px 14px", borderBottom: i < questions.length - 1 ? `0.5px solid ${C.line}` : "none" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <div style={{ fontSize: 14, flex: 1 }}>{i + 1}. {qq.question}</div>
              <button onClick={() => del(qq.id)} style={ghostBtnSm}><Trash2 size={13} color={C.red} /></button>
            </div>
            <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>
              {["a", "b", "c", "d"].map((k) => <span key={k} style={{ marginRight: 10, color: qq.correct === k ? C.green : C.muted, fontWeight: qq.correct === k ? 600 : 400 }}>{k.toUpperCase()}: {qq["option_" + k]}</span>)}
            </div>
          </div>
        ))}
      </div>}

      {mode === "add" && <div style={{ ...glassCard, padding: 14 }}>
        <Label>Question</Label>
        <input placeholder="e.g. She ___ to school every day." value={q.question} onChange={(e) => setQ({ ...q, question: e.target.value })} style={inputStyle} />
        {["a", "b", "c", "d"].map((k) => (
          <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
            <button onClick={() => setQ({ ...q, correct: k })} style={{ width: 30, height: 30, borderRadius: 8, border: "none", cursor: "pointer", background: q.correct === k ? C.green : "#E4E6E9", color: q.correct === k ? "#fff" : C.ink2, fontSize: 13, fontWeight: 600 }}>{k.toUpperCase()}</button>
            <input placeholder={`Option ${k.toUpperCase()}`} value={q[k]} onChange={(e) => setQ({ ...q, [k]: e.target.value })} style={{ ...inputStyle, flex: 1 }} />
          </div>
        ))}
        <div style={{ fontSize: 11, color: C.muted, margin: "8px 0" }}>Tap a letter to mark the correct answer (green = correct).</div>
        <button disabled={busy} onClick={addOne} style={solidBtn}>{busy ? "Saving…" : "Add question"}</button>
      </div>}

      {mode === "csv" && <div style={{ ...glassCard, padding: 14 }}>
        <div style={{ fontSize: 12, color: C.ink2, marginBottom: 8, lineHeight: 1.6 }}>Paste one question per line, columns separated by <b>|</b> (pipe):<br /><span style={{ fontFamily: "monospace", fontSize: 11, color: C.muted }}>question | A | B | C | D | correct(a/b/c/d)</span></div>
        <textarea value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={"She ___ to school. | go | goes | going | gone | b\nThey ___ football. | plays | play | played | playing | b"} style={{ ...inputStyle, minHeight: 120, fontFamily: "monospace", fontSize: 12, resize: "vertical" }} />
        <button disabled={busy} onClick={importCsv} style={{ ...solidBtn, marginTop: 10 }}><Upload size={15} /> {busy ? "Importing…" : "Import questions"}</button>
      </div>}
    </div>
  );
}

// Parse "question | a | b | c | d | correct" lines into question rows.
function parseCsv(text) {
  return text.split("\n").map((line) => {
    const p = line.split("|").map((x) => x.trim());
    if (p.length < 6) return null;
    const correct = p[5].toLowerCase();
    if (!["a", "b", "c", "d"].includes(correct)) return null;
    if (!p[0] || !p[1] || !p[2] || !p[3] || !p[4]) return null;
    return { question: p[0], a: p[1], b: p[2], c: p[3], d: p[4], correct };
  }).filter(Boolean);
}

// ---------------- ADMIN: AUCTION ----------------
function AdminAuction({ student }) {
  const [data, setData] = useState(null);
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [adding, setAdding] = useState(false);
  const [np, setNp] = useState({ name: "", description: "", startCoins: "" });
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => { const d = await api.loadAuction(student?.id); setData(d); setDate(d.settings.auction_date || ""); setNote(d.settings.note || ""); return d; };
  useEffect(() => { load(); }, []);
  if (!data) return <div style={{ padding: 20 }}><Empty msg="Loading…" /></div>;
  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2000); };

  const saveSettings = async () => { await api.setAuctionSettings(date || null, note || null); flash("Saved"); await load(); };
  const addProduct = async () => {
    if (!np.name.trim()) return;
    setBusy(true);
    await api.addAuctionProduct({ name: np.name.trim(), description: np.description.trim(), startCoins: Number(np.startCoins) || 0, sortOrder: data.products.length });
    setNp({ name: "", description: "", startCoins: "" }); setAdding(false); setBusy(false); await load(); flash("Product added");
  };
  const del = async (id) => { await api.deleteAuctionProduct(id); await load(); flash("Deleted"); };

  return (
    <div style={{ padding: 20 }}>
      <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 2 }}>Auction manager</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 14 }}>Set the date, add prizes with a starting coin price.</div>

      <div style={{ ...glassCard, padding: 14, marginBottom: 16 }}>
        <Label>Auction date</Label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} />
        <div style={{ marginTop: 10 }}><Label>Note (optional)</Label><input placeholder="e.g. Bring your coins!" value={note} onChange={(e) => setNote(e.target.value)} style={inputStyle} /></div>
        <button onClick={saveSettings} style={{ ...solidBtn, marginTop: 10 }}>Save date &amp; note</button>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 500 }}>Products ({data.products.length})</span>
        <button onClick={() => setAdding((a) => !a)} style={solidBtnSm}><Plus size={14} /> Product</button>
      </div>
      {adding && <div style={{ ...glassCard, padding: 14, marginBottom: 12 }}>
        <Label>Name</Label>
        <input placeholder="e.g. AirPods" value={np.name} onChange={(e) => setNp({ ...np, name: e.target.value })} style={inputStyle} />
        <div style={{ marginTop: 8 }}><Label>Description (optional)</Label><input placeholder="Short description" value={np.description} onChange={(e) => setNp({ ...np, description: e.target.value })} style={inputStyle} /></div>
        <div style={{ marginTop: 8 }}><Label>Starting coins</Label><input placeholder="e.g. 300" value={np.startCoins} onChange={(e) => setNp({ ...np, startCoins: e.target.value.replace(/\D/g, "") })} style={inputStyle} /></div>
        <button disabled={busy} onClick={addProduct} style={{ ...solidBtn, marginTop: 10 }}>{busy ? "Saving…" : "Add product"}</button>
      </div>}

      <div style={{ ...glassCard, overflow: "hidden" }}>
        {data.products.length === 0 && <Empty msg="No products yet." />}
        {data.products.map((p, i) => {
          const likes = data.likes.filter((l) => l.product_id === p.id).length;
          const comments = data.comments.filter((c) => c.product_id === p.id).length;
          return <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", borderBottom: i < data.products.length - 1 ? `0.5px solid ${C.line}` : "none" }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: C.purpleBg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Gift size={20} color={C.purpleInk} /></div>
            <div style={{ flex: 1 }}><div style={{ fontSize: 14 }}>{p.name}</div><div style={{ fontSize: 11, color: C.muted }}>from {p.start_coins} coins · <Heart size={11} style={{ verticalAlign: -1 }} /> {likes} · <MessageCircle size={11} style={{ verticalAlign: -1 }} /> {comments}</div></div>
            <button onClick={() => del(p.id)} style={ghostBtnSm}><Trash2 size={14} color={C.red} /></button>
          </div>;
        })}
      </div>
      {toast && <Toast>{toast}</Toast>}
    </div>
  );
}

// ---------------- ADMIN: EARN REASONS (coin values) ----------------
function AdminEarnReasons({ db, refresh }) {
  const [adding, setAdding] = useState(false);
  const [nr, setNr] = useState({ label: "", coin: "", kind: "earn" });
  const [edit, setEdit] = useState(null);
  const [editVal, setEditVal] = useState({ label: "", coin: "", kind: "earn" });
  const [toast, setToast] = useState("");
  const all = (db.reasonRows || []).slice();
  const earnRows = all.filter((r) => (r.coin_value || 0) >= 0).sort((a, b) => (b.coin_value || 0) - (a.coin_value || 0));
  const loseRows = all.filter((r) => (r.coin_value || 0) < 0).sort((a, b) => (a.coin_value || 0) - (b.coin_value || 0));
  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2000); };

  const signed = (kind, coin) => (kind === "lose" ? -1 : 1) * (Number(coin) || 0);
  const add = async () => { if (!nr.label.trim()) return; await api.addReasonFull(nr.label.trim(), signed(nr.kind, nr.coin)); setNr({ label: "", coin: "", kind: "earn" }); setAdding(false); await refresh(); flash("Added"); };
  const save = async (id) => { await api.updateReason(id, { label: editVal.label, coin_value: signed(editVal.kind, editVal.coin) }); setEdit(null); await refresh(); flash("Saved"); };
  const del = async (id) => { await api.deleteReason(id); await refresh(); flash("Deleted"); };

  const KindToggle = ({ val, set }) => (
    <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
      {[["earn", "Earn +", C.green, C.greenBg], ["lose", "Lose −", C.red, C.redBg]].map(([k, l, col, bg]) => (
        <button key={k} onClick={() => set(k)} style={{ flex: 1, border: `1px solid ${val === k ? col : C.line}`, background: val === k ? bg : C.card, color: val === k ? col : C.ink2, borderRadius: 8, padding: "7px 0", fontSize: 13, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>{l}</button>
      ))}
    </div>
  );

  const Row = ({ r, i, n, negative }) => (
    <div style={{ padding: "11px 14px", borderBottom: i < n - 1 ? `0.5px solid ${C.line}` : "none" }}>
      {edit === r.id ? (
        <div>
          <KindToggle val={editVal.kind} set={(k) => setEditVal({ ...editVal, kind: k })} />
          <input value={editVal.label} onChange={(e) => setEditVal({ ...editVal, label: e.target.value })} style={inputStyle} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <input value={editVal.coin} onChange={(e) => setEditVal({ ...editVal, coin: e.target.value.replace(/\D/g, "") })} style={{ ...inputStyle, width: 90 }} />
            <button onClick={() => save(r.id)} style={{ ...solidBtnSm, flex: 1 }}>Save</button>
            <button onClick={() => setEdit(null)} style={ghostBtnSm}><X size={15} /></button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ flex: 1, fontSize: 14 }}>{r.label}</span>
          <span style={{ fontSize: 15, fontWeight: 600, color: negative ? C.red : C.green }}>{negative ? "" : "+"}{r.coin_value}</span>
          <button onClick={() => { setEdit(r.id); setEditVal({ label: r.label, coin: String(Math.abs(r.coin_value || 0) || ""), kind: (r.coin_value || 0) < 0 ? "lose" : "earn" }); }} style={ghostBtnSm}><Pencil size={13} color={C.ink2} /></button>
          <button onClick={() => del(r.id)} style={ghostBtnSm}><Trash2 size={13} color={C.red} /></button>
        </div>
      )}
    </div>
  );

  return (
    <div style={{ padding: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <div style={{ fontSize: 16, fontWeight: 500 }}>Coin reasons</div>
        <button onClick={() => setAdding((a) => !a)} style={solidBtnSm}><Plus size={14} /> Reason</button>
      </div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 14 }}>Set what earns (+) and what loses (−) coins. Students see both.</div>
      {adding && <div style={{ ...glassCard, padding: 14, marginBottom: 12 }}>
        <Label>Type</Label>
        <KindToggle val={nr.kind} set={(k) => setNr({ ...nr, kind: k })} />
        <Label>Reason</Label>
        <input placeholder={nr.kind === "lose" ? "e.g. Late to class" : "e.g. Invite a friend"} value={nr.label} onChange={(e) => setNr({ ...nr, label: e.target.value })} style={inputStyle} />
        <div style={{ marginTop: 8 }}><Label>Coins ({nr.kind === "lose" ? "will be −" : "will be +"})</Label><input placeholder="e.g. 100" value={nr.coin} onChange={(e) => setNr({ ...nr, coin: e.target.value.replace(/\D/g, "") })} style={inputStyle} /></div>
        <button onClick={add} style={{ ...solidBtn, marginTop: 10 }}>Add</button>
      </div>}

      <div style={{ fontSize: 12, fontWeight: 600, color: C.green, margin: "4px 0 6px", textTransform: "uppercase", letterSpacing: 0.5 }}>Earn coins (+)</div>
      <div style={{ ...glassCard, overflow: "hidden", marginBottom: 16 }}>
        {earnRows.length === 0 && <Empty msg="No earning reasons yet." />}
        {earnRows.map((r, i) => <Row key={r.id} r={r} i={i} n={earnRows.length} negative={false} />)}
      </div>

      <div style={{ fontSize: 12, fontWeight: 600, color: C.red, margin: "4px 0 6px", textTransform: "uppercase", letterSpacing: 0.5 }}>Lose coins (−)</div>
      <div style={{ ...glassCard, overflow: "hidden" }}>
        {loseRows.length === 0 && <Empty msg="No docking reasons yet." />}
        {loseRows.map((r, i) => <Row key={r.id} r={r} i={i} n={loseRows.length} negative={true} />)}
      </div>
      {toast && <Toast>{toast}</Toast>}
    </div>
  );
}

// ---------------- ADMIN: BROADCAST ----------------
function AdminBroadcast() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [confirm, setConfirm] = useState(false);

  const send = async () => {
    if (!text.trim()) return;
    setBusy(true); setResult(null);
    try {
      const r = await api.broadcastToAll(text.trim());
      setResult(r);
    } catch (e) {
      setResult({ error: String(e.message || e) });
    }
    setBusy(false); setConfirm(false);
  };

  return (
    <div style={{ padding: 20 }}>
      <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 2 }}>Send announcement</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 14 }}>Sends a Telegram message to every student who has opened the app.</div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type your message to all students…"
        rows={5}
        style={{ ...inputStyle, resize: "vertical", lineHeight: 1.5 }}
      />
      <div style={{ fontSize: 11, color: C.muted, margin: "6px 0 12px" }}>Tip: you can use <b>&lt;b&gt;bold&lt;/b&gt;</b> and line breaks. Photos coming later.</div>

      {!confirm ? (
        <button disabled={!text.trim()} onClick={() => setConfirm(true)} style={{ ...solidBtn, opacity: text.trim() ? 1 : 0.4 }}><Send size={16} /> Send to all students</button>
      ) : (
        <div style={{ ...glassCard, padding: 14, background: C.warnBg, border: `1px solid ${C.amber}` }}>
          <div style={{ fontSize: 14, fontWeight: 500, color: C.amberInk2, marginBottom: 4 }}>Send to everyone?</div>
          <div style={{ fontSize: 13, color: C.amberInk, marginBottom: 12 }}>This message goes to all students at once. This can't be undone.</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button disabled={busy} onClick={send} style={{ ...solidBtn, flex: 1 }}>{busy ? "Sending…" : "Yes, send now"}</button>
            <button disabled={busy} onClick={() => setConfirm(false)} style={ghostBtn}>Cancel</button>
          </div>
        </div>
      )}

      {result && !result.error && (
        <div style={{ ...glassCard, padding: 14, marginTop: 14, background: C.greenBg, border: `1px solid ${C.green}` }}>
          <div style={{ fontSize: 14, fontWeight: 500, color: C.greenInk }}>Sent!</div>
          <div style={{ fontSize: 13, color: C.greenInk, marginTop: 4 }}>Delivered to {result.sent} of {result.total} students.{result.failed > 0 ? ` ${result.failed} couldn't be reached (they may not have opened the app).` : ""}</div>
        </div>
      )}
      {result && result.error && (
        <div style={{ ...glassCard, padding: 14, marginTop: 14, background: C.redBg, border: `1px solid ${C.red}` }}>
          <div style={{ fontSize: 14, fontWeight: 500, color: C.redInk }}>Something went wrong</div>
          <div style={{ fontSize: 13, color: C.redInk, marginTop: 4 }}>{result.error}</div>
        </div>
      )}
    </div>
  );
}

// ================= VOCABULARY =================
function VocabSection({ student, back }) {
  const [data, setData] = useState(null);
  const [openUnit, setOpenUnit] = useState(null);

  const load = async () => { const d = await api.loadVocab(student.id, student.group_id); setData(d); return d; };
  useEffect(() => { load(); }, [student.id]);

  if (!data) return <div style={{ padding: 20 }}><Empty msg="Loading…" /></div>;
  if (!data.book) return <div style={{ padding: 20 }}><button onClick={back} style={linkBtn}><ChevronLeft size={16} /> Back</button><Empty msg="No vocabulary book for your group yet." /></div>;

  if (openUnit) {
    const unit = data.units.find((u) => u.id === openUnit);
    const words = data.words.filter((w) => w.unit_id === openUnit).sort((a, b) => a.sort_order - b.sort_order);
    return <VocabUnit student={student} unit={unit} words={words} progress={data.progress.find((p) => p.unit_id === openUnit)} reload={load} back={() => { setOpenUnit(null); load(); }} />;
  }

  const units = data.units.slice().sort((a, b) => a.sort_order - b.sort_order);
  const prog = (uid) => data.progress.find((p) => p.unit_id === uid);
  const wordCount = (uid) => data.words.filter((w) => w.unit_id === uid).length;

  return (
    <div style={{ padding: 20 }}>
      <button onClick={back} style={{ ...linkBtn, marginBottom: 14 }}><ChevronLeft size={16} /> Back</button>
      <div style={{ fontSize: 18, fontWeight: 500 }}>{data.book.title}</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 16 }}>Learn words unit by unit · 3 steps each</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {units.map((u) => { const p = prog(u.id); const done = p?.met && p?.known && p?.used;
          return (
            <div key={u.id} onClick={() => setOpenUnit(u.id)} style={{ ...glassCard, padding: 14, display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: done ? C.greenBg : C.accentBg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                {done ? <CircleCheck size={22} color={C.green} /> : <BookOpen size={20} color={C.accentInk} />}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 500 }}>Unit {u.number} · {u.title}</div>
                <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                  {wordCount(u.id)} words · {p ? [p.met && "Meet", p.known && "Know", p.used && "Use"].filter(Boolean).join(" · ") || "not started" : "not started"}
                </div>
              </div>
              <ChevronRight size={20} color={C.muted} />
            </div>
          );
        })}
        {units.length === 0 && <Empty msg="No units yet." />}
      </div>
    </div>
  );
}

function VocabUnit({ student, unit, words, progress, reload, back }) {
  const [stage, setStage] = useState("menu"); // menu | meet | know | use

  if (stage === "meet") return <VocabMeet student={student} unit={unit} words={words} reload={reload} back={() => setStage("menu")} />;
  if (stage === "know") return <VocabKnow student={student} unit={unit} words={words} reload={reload} back={() => setStage("menu")} />;
  if (stage === "use") return <VocabUse student={student} unit={unit} words={words} reload={reload} back={() => setStage("menu")} />;

  const steps = [
    { key: "meet", label: "1 · Meet", desc: "See the words — flashcards", icon: Square, done: progress?.met, tint: C.accentBg, ink: C.accentInk },
    { key: "know", label: "2 · Know", desc: "Test your memory — quiz", icon: Target, done: progress?.known, tint: C.greenBg, ink: C.greenInk },
    { key: "use", label: "3 · Use", desc: "Write your own sentences", icon: Pencil, done: progress?.used, tint: C.amberBg, ink: C.amberInk2 },
  ];
  return (
    <div style={{ padding: 20 }}>
      <button onClick={back} style={{ ...linkBtn, marginBottom: 14 }}><ChevronLeft size={16} /> Units</button>
      <div style={{ fontSize: 18, fontWeight: 500 }}>Unit {unit.number} · {unit.title}</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 16 }}>{words.length} words · do the 3 steps in order</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {steps.map((s) => { const I = s.icon;
          return (
            <div key={s.key} onClick={() => setStage(s.key)} style={{ ...glassCard, padding: 15, display: "flex", alignItems: "center", gap: 13, cursor: "pointer", background: s.tint }}>
              <I size={24} color={s.ink} />
              <div style={{ flex: 1 }}><div style={{ fontSize: 15, fontWeight: 500, color: s.ink }}>{s.label}</div><div style={{ fontSize: 12, color: s.ink, opacity: 0.8 }}>{s.desc}</div></div>
              {s.done ? <CircleCheck size={20} color={s.ink} /> : <ChevronRight size={20} color={s.ink} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Stage 1 — flashcards
function VocabMeet({ student, unit, words, reload, back }) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const w = words[i];
  const last = i === words.length - 1;
  if (!w) return <div style={{ padding: 20 }}><button onClick={back} style={linkBtn}><ChevronLeft size={16} /> Back</button><Empty msg="No words." /></div>;

  const next = async () => { if (last) { await api.markVocabMet(student.id, unit.id); await reload(); back(); } else { setI(i + 1); setFlipped(false); } };

  return (
    <div style={{ padding: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <button onClick={back} style={linkBtn}><X size={18} /></button>
        <div style={{ flex: 1, height: 6, background: C.line, borderRadius: 6, overflow: "hidden" }}><div style={{ width: `${((i + 1) / words.length) * 100}%`, height: "100%", background: C.accent }} /></div>
        <span style={{ fontSize: 12, color: C.muted }}>{i + 1}/{words.length}</span>
      </div>
      <div onClick={() => setFlipped(!flipped)} style={{ ...glassCard, padding: "32px 20px", textAlign: "center", cursor: "pointer", minHeight: 180, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div style={{ fontSize: 24, fontWeight: 500, marginBottom: 6 }}>{w.word}</div>
        {!flipped ? <div style={{ fontSize: 12, color: C.muted }}>tap to see meaning</div>
          : <div style={{ borderTop: `0.5px solid ${C.line}`, paddingTop: 14, marginTop: 8 }}>
              {w.translation && <div style={{ fontSize: 16, color: C.accentInk, marginBottom: 8 }}>{w.translation}</div>}
              {w.example && <div style={{ fontSize: 14, color: C.ink2, fontStyle: "italic" }}>"{w.example}"</div>}
            </div>}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        {i > 0 && <button onClick={() => { setI(i - 1); setFlipped(false); }} style={{ ...ghostBtn, flex: 1 }}>Previous</button>}
        <button onClick={next} style={{ ...solidBtn, flex: 1 }}>{last ? "Finish" : "Next"} <ArrowRight size={16} /></button>
      </div>
    </div>
  );
}

// Stage 2 — recall quiz (pick the meaning)
function VocabKnow({ student, unit, words, reload, back }) {
  const pool = words.filter((w) => w.translation);
  const [qs] = useState(() => shuffleArr(pool).slice(0, Math.min(10, pool.length)));
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  if (qs.length === 0) return <div style={{ padding: 20 }}><button onClick={back} style={linkBtn}><ChevronLeft size={16} /> Back</button><Empty msg="Not enough words to quiz." /></div>;

  const q = qs[i];
  const opts = useMemoOpts(q, pool);
  const last = i === qs.length - 1;

  const choose = (opt) => {
    if (picked) return;
    setPicked(opt);
    if (opt === q.translation) setScore((s) => s + 1);
  };
  const next = async () => {
    if (last) { await api.finishVocabKnow(student.id, unit.id, score + (picked === q.translation ? 0 : 0), qs.length); await reload(); setDone(true); }
    else { setI(i + 1); setPicked(null); }
  };

  if (done) return (
    <div style={{ padding: 20, textAlign: "center" }}>
      <div style={{ width: 70, height: 70, borderRadius: "50%", background: C.greenBg, display: "flex", alignItems: "center", justifyContent: "center", margin: "16px auto" }}><Target size={32} color={C.green} /></div>
      <div style={{ fontSize: 20, fontWeight: 500 }}>{score}/{qs.length}</div>
      <div style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>Nice work! Now try step 3 — Use.</div>
      <button onClick={back} style={{ ...solidBtn, marginTop: 16 }}>Done</button>
    </div>
  );

  return (
    <div style={{ padding: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <button onClick={back} style={linkBtn}><X size={18} /></button>
        <div style={{ flex: 1, height: 6, background: C.line, borderRadius: 6, overflow: "hidden" }}><div style={{ width: `${((i + 1) / qs.length) * 100}%`, height: "100%", background: C.green }} /></div>
        <span style={{ fontSize: 12, color: C.muted }}>{i + 1}/{qs.length}</span>
      </div>
      <div style={{ fontSize: 18, fontWeight: 500, marginBottom: 16 }}>What does <span style={{ color: C.green }}>{q.word}</span> mean?</div>
      {opts.map((opt, k) => {
        const isPicked = picked === opt;
        const isRight = opt === q.translation;
        let bg = C.card, border = C.lineStrong, color = C.ink;
        if (picked) { if (isRight) { bg = C.greenBg; border = C.green; color = C.greenInk; } else if (isPicked) { bg = C.redBg; border = C.red; color = C.redInk; } }
        return <div key={k} onClick={() => choose(opt)} style={{ padding: "13px 14px", borderRadius: 12, border: `1.5px solid ${border}`, background: bg, color, marginBottom: 10, cursor: picked ? "default" : "pointer", fontSize: 15 }}>{opt}</div>;
      })}
      {picked && <button onClick={next} style={{ ...solidBtn, background: C.green, marginTop: 6 }}>{last ? "Finish" : "Next"} <ArrowRight size={16} /></button>}
    </div>
  );
}

// Stage 3 — write sentences
function VocabUse({ student, unit, words, reload, back }) {
  const [i, setI] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [doneAll, setDoneAll] = useState(false);
  const w = words[i];
  const last = i === words.length - 1;
  if (!w) return <div style={{ padding: 20 }}><button onClick={back} style={linkBtn}><ChevronLeft size={16} /> Back</button><Empty msg="No words." /></div>;

  const submit = async () => {
    if (!text.trim()) return;
    setBusy(true);
    await api.submitVocabSentence(student.id, w.id, text.trim(), unit.id, last);
    setBusy(false); setText("");
    if (last) { await reload(); setDoneAll(true); } else setI(i + 1);
  };

  if (doneAll) return (
    <div style={{ padding: 20, textAlign: "center" }}>
      <div style={{ width: 70, height: 70, borderRadius: "50%", background: C.amberBg, display: "flex", alignItems: "center", justifyContent: "center", margin: "16px auto" }}><Trophy size={32} color={C.amberInk2} /></div>
      <div style={{ fontSize: 18, fontWeight: 500 }}>Unit complete!</div>
      <div style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>You finished all 3 steps. Your teacher may review your sentences.</div>
      <button onClick={back} style={{ ...solidBtn, marginTop: 16 }}>Done</button>
    </div>
  );

  return (
    <div style={{ padding: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <button onClick={back} style={linkBtn}><X size={18} /></button>
        <div style={{ flex: 1, height: 6, background: C.line, borderRadius: 6, overflow: "hidden" }}><div style={{ width: `${((i + 1) / words.length) * 100}%`, height: "100%", background: C.amber }} /></div>
        <span style={{ fontSize: 12, color: C.muted }}>{i + 1}/{words.length}</span>
      </div>
      <div style={{ fontSize: 13, color: C.muted, marginBottom: 6 }}>Write your own sentence using:</div>
      <div style={{ fontSize: 22, fontWeight: 500, color: C.amberInk2, marginBottom: 4 }}>{w.word}</div>
      {w.translation && <div style={{ fontSize: 13, color: C.muted, marginBottom: 12 }}>{w.translation}</div>}
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a full sentence…" rows={3} style={{ ...inputStyle, resize: "vertical", lineHeight: 1.5 }} />
      <button disabled={!text.trim() || busy} onClick={submit} style={{ ...solidBtn, background: C.amber, color: C.amberInk2, marginTop: 10, opacity: text.trim() && !busy ? 1 : 0.4 }}>{busy ? "Saving…" : last ? "Finish unit" : "Next word"} <ArrowRight size={16} /></button>
      {w.example && <div style={{ fontSize: 12, color: C.muted, marginTop: 12, fontStyle: "italic" }}>Example: "{w.example}"</div>}
    </div>
  );
}

// helpers for vocab quiz
function shuffleArr(a) { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[x[i], x[j]] = [x[j], x[i]]; } return x; }
function useMemoOpts(q, pool) {
  return React.useMemo(() => {
    const wrong = shuffleArr(pool.filter((w) => w.id !== q.id && w.translation)).slice(0, 3).map((w) => w.translation);
    return shuffleArr([q.translation, ...wrong]);
  }, [q.id]);
}

// ================= REWARDS: rank cards + badges =================
const LEVELS = [
  { key: "Beginner", code: "A1", next: "Elementary A2" },
  { key: "Elementary", code: "A2", next: "Pre-Intermediate B1" },
  { key: "Pre-Intermediate", code: "B1", next: "Intermediate B2" },
  { key: "Intermediate", code: "B2", next: "Advanced C1" },
  { key: "Advanced", code: "C1", next: "IELTS / Mastery" },
];
const levelInfo = (k) => LEVELS.find((l) => l.key === k) || LEVELS[0];

// load html-to-image once, from CDN, at click time
let _h2iPromise = null;
function loadH2I() {
  if (window.htmlToImage) return Promise.resolve(window.htmlToImage);
  if (_h2iPromise) return _h2iPromise;
  _h2iPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/html-to-image/1.11.11/html-to-image.min.js";
    s.onload = () => resolve(window.htmlToImage);
    s.onerror = reject;
    document.body.appendChild(s);
  });
  return _h2iPromise;
}

async function makeCardPng(node) {
  const h2i = await loadH2I();
  return await h2i.toPng(node, { pixelRatio: 3, cacheBust: true, width: 360, height: 640 });
}
// Try a real download; works in normal browsers. Returns true if it likely worked.
function tryDownload(dataUrl, filename) {
  try {
    const a = document.createElement("a");
    a.download = filename; a.href = dataUrl;
    document.body.appendChild(a); a.click(); a.remove();
    return true;
  } catch (e) { return false; }
}

// One card renderer — style x data. Fixed 360x640 (9:16), scaled to fit.
function ShareCard({ style, kind, student, level, badge, cardRef }) {
  const li = kind === "level" ? levelInfo(level) : null;
  const name = student?.name || "Student";
  const coins = student?.balance ?? 0;
  const S = { width: 360, height: 640, position: "relative", overflow: "hidden", fontFamily: "'Oswald','Montserrat',sans-serif", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", padding: "40px 26px 36px", boxSizing: "border-box" };
  const title = kind === "level" ? li.code : (badge?.label || "Badge");
  const subtitle = kind === "level" ? `${level} — complete` : (badge?.description || "");

  // shared stat row
  const stats = (col, lcol) => (
    <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
      {[[coins, "COINS"], [rankOfGlobal(student), "RANK"]].map(([v, l], i) => (
        <div key={i} style={{ border: `1px solid ${col}`, borderRadius: 12, padding: "10px 16px", textAlign: "center", minWidth: 80 }}>
          <div style={{ fontWeight: 800, fontSize: 24 }}>{v}</div>
          <div style={{ fontSize: 10, color: lcol, letterSpacing: 1, marginTop: 2 }}>{l}</div>
        </div>
      ))}
    </div>
  );

  // WHITE
  if (style === "white") return (
    <div ref={cardRef} style={{ ...S, color: "#0f2148", background: "radial-gradient(300px 220px at 50% 10%, rgba(120,150,255,.16), rgba(255,255,255,0) 60%), linear-gradient(160deg,#fff,#eef2fb)" }}>
      <div style={{ letterSpacing: 5, color: "#2d4a86", fontSize: 12, fontWeight: 600 }}>PREMIER · PTC</div>
      <div style={{ fontSize: 10, letterSpacing: 3, color: "#8a97b5", marginTop: 6 }}>◆ {kind === "level" ? "RANK UNLOCKED" : "BADGE EARNED"} ◆</div>
      <div style={{ width: 150, height: 150, marginTop: 24, position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ position: "absolute", inset: 0, clipPath: "polygon(50% 0,93% 25%,93% 75%,50% 100%,7% 75%,7% 25%)", background: "linear-gradient(160deg,#ffd976,#f0a832 48%,#d78f1e,#ffd976)", boxShadow: "0 10px 24px rgba(240,168,50,.4)" }} />
        <div style={{ position: "absolute", inset: 6, clipPath: "polygon(50% 0,93% 25%,93% 75%,50% 100%,7% 75%,7% 25%)", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
          <div style={{ fontWeight: 900, fontSize: kind === "level" ? 58 : 30, color: "#122a55", lineHeight: 1, textAlign: "center" }}>{title}</div>
        </div>
      </div>
      <div style={{ fontWeight: 700, fontSize: 30, textTransform: "uppercase", marginTop: 18, textAlign: "center", lineHeight: 1.05 }}>{name}</div>
      <div style={{ color: "#2d4a86", fontWeight: 700, fontSize: 13, marginTop: 6, letterSpacing: 1, textTransform: "uppercase" }}>{subtitle}</div>
      {stats("#dbe3f2", "#8a97b5")}
      <div style={{ marginTop: "auto", textAlign: "center" }}>
        {kind === "level" && <div style={{ background: "linear-gradient(90deg,#1d60c9,#2d4a86)", color: "#fff", padding: "11px 26px", borderRadius: 40, fontWeight: 600, letterSpacing: 1, fontSize: 14 }}>NEXT: {li.next} →</div>}
        <div style={{ color: "#2d4a86", fontWeight: 600, marginTop: 12, fontSize: 13 }}>@UmrbekTeacher</div>
      </div>
    </div>
  );

  // NEON PURPLE
  if (style === "neon") return (
    <div ref={cardRef} style={{ ...S, background: "radial-gradient(280px 280px at 50% 30%, rgba(120,90,255,.3), rgba(0,0,0,0) 60%), linear-gradient(160deg,#0a0720,#05030f)" }}>
      <div style={{ letterSpacing: 5, color: "#9d7bff", fontSize: 12 }}>PREMIER · PTC</div>
      <div style={{ fontSize: 10, letterSpacing: 3, color: "#7b6ab0", marginTop: 6 }}>◆ {kind === "level" ? "RANK UNLOCKED" : "BADGE EARNED"} ◆</div>
      <div style={{ marginTop: 24, width: 160, height: 160, borderRadius: "50%", border: "3px solid #9d7bff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 0 40px rgba(140,90,255,.65), inset 0 0 26px rgba(140,90,255,.18)" }}>
        <div style={{ fontWeight: 700, fontSize: kind === "level" ? 64 : 30, color: "#fff", textShadow: "0 0 18px rgba(150,100,255,.8)", textAlign: "center", padding: "0 8px", lineHeight: 1 }}>{title}</div>
      </div>
      <div style={{ fontWeight: 700, fontSize: 30, textTransform: "uppercase", marginTop: 20, textAlign: "center", textShadow: "0 0 12px rgba(150,100,255,.5)", lineHeight: 1.05 }}>{name}</div>
      <div style={{ color: "#9d7bff", letterSpacing: 2, marginTop: 6, fontSize: 13, textTransform: "uppercase" }}>{subtitle}</div>
      {stats("rgba(150,100,255,.4)", "#9d7bff")}
      <div style={{ marginTop: "auto", textAlign: "center" }}>
        {kind === "level" && <div style={{ border: "1.5px solid #9d7bff", color: "#c6b8ff", padding: "10px 24px", borderRadius: 30, letterSpacing: 1, fontSize: 13, boxShadow: "0 0 20px rgba(150,100,255,.4)" }}>NEXT: {li.code === "C1" ? "MASTERY" : li.next} →</div>}
        <div style={{ color: "#9d7bff", marginTop: 12, fontSize: 13 }}>@UmrbekTeacher</div>
      </div>
    </div>
  );

  // HOLO MEMBER CARD
  if (style === "holo") return (
    <div ref={cardRef} style={{ ...S, background: "linear-gradient(160deg,#1a1442,#0d0a24)" }}>
      <div style={{ letterSpacing: 5, color: "#c6b8ff", fontSize: 11, fontWeight: 600 }}>PREMIER · PTC · {kind === "level" ? "MEMBER" : "BADGE"}</div>
      <div style={{ marginTop: 26, width: 300, height: 188, borderRadius: 18, position: "relative", overflow: "hidden", background: "linear-gradient(120deg,#7b5cff,#d14fd6 30%,#ff8a5c 55%,#5ce1ff 80%,#7b5cff)", boxShadow: "0 18px 44px rgba(123,92,255,.45)" }}>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(115deg,rgba(255,255,255,0) 40%,rgba(255,255,255,.4) 50%,rgba(255,255,255,0) 60%)" }} />
        <div style={{ position: "absolute", inset: 2, borderRadius: 16, background: "linear-gradient(160deg,rgba(20,15,50,.86),rgba(13,10,36,.92))", padding: "18px 20px", display: "flex", flexDirection: "column" }}>
          <div style={{ width: 38, height: 28, borderRadius: 6, background: "linear-gradient(135deg,#f6d87a,#c89a3a)" }} />
          <div style={{ position: "absolute", top: 16, right: 20, fontWeight: 700, fontSize: kind === "level" ? 42 : 22, color: "#fff", textAlign: "right", lineHeight: 1 }}>{title}<div style={{ fontSize: 10, letterSpacing: 2, color: "#c6b8ff", fontWeight: 500 }}>{kind === "level" ? "LEVEL" : ""}</div></div>
          <div style={{ marginTop: "auto", fontWeight: 700, fontSize: 22, letterSpacing: 1, textTransform: "uppercase" }}>{name}</div>
          <div style={{ fontSize: 11, color: "#c6b8ff", letterSpacing: 1, marginTop: 2, textTransform: "uppercase" }}>{subtitle}</div>
        </div>
      </div>
      {stats("rgba(198,184,255,.3)", "#9c8fd0")}
      <div style={{ marginTop: "auto", textAlign: "center" }}>
        {kind === "level" && <div style={{ background: "linear-gradient(90deg,#7b5cff,#d14fd6)", padding: "11px 26px", borderRadius: 30, letterSpacing: 1, fontSize: 13 }}>NEXT: {li.code === "C1" ? "MASTERY" : li.next} →</div>}
        <div style={{ color: "#c6b8ff", marginTop: 12, fontSize: 13 }}>@UmrbekTeacher</div>
      </div>
    </div>
  );

  // TICKET / BOARDING PASS
  if (style === "ticket") return (
    <div ref={cardRef} style={{ ...S, color: "#13233f", background: "#eef1f6", justifyContent: "center", padding: 0 }}>
      <div style={{ width: 300, background: "#fff", borderRadius: 20, overflow: "hidden", boxShadow: "0 24px 50px rgba(20,40,80,.18)" }}>
        <div style={{ background: "linear-gradient(135deg,#102c52,#1d4f99)", color: "#fff", padding: "26px 24px" }}>
          <div style={{ color: "#9FC3EE", fontSize: 11, letterSpacing: 2 }}>PREMIER · PTC · {kind === "level" ? "LEVEL PASS" : "BADGE"}</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 10 }}>
            <div style={{ fontWeight: 800, fontSize: kind === "level" ? 64 : 34, lineHeight: .9 }}>{title}</div>
            {kind === "level" && <div style={{ fontSize: 16, letterSpacing: 2, color: "#E9C072" }}>{level.toUpperCase()}</div>}
          </div>
        </div>
        <div style={{ borderTop: "2px dashed #cdd6e4", position: "relative" }} />
        <div style={{ padding: 24 }}>
          <div style={{ fontWeight: 700, fontSize: 26, textTransform: "uppercase" }}>{name}</div>
          <div style={{ color: "#1d4f99", fontWeight: 600, fontSize: 12, marginTop: 4, textTransform: "uppercase" }}>{subtitle}</div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 18, textAlign: "center" }}>
            {[[coins, "COINS"], [rankOfGlobal(student), "RANK"]].map(([v, l], i) => (
              <div key={i}><div style={{ fontWeight: 800, fontSize: 22 }}>{v}</div><div style={{ fontSize: 11, color: "#8695ad" }}>{l}</div></div>
            ))}
          </div>
          <div style={{ marginTop: 18, height: 36, background: "repeating-linear-gradient(90deg,#13233f 0 3px,#fff 3px 6px,#13233f 6px 8px,#fff 8px 13px)" }} />
          <div style={{ textAlign: "center", color: "#1d4f99", fontWeight: 600, fontSize: 12, marginTop: 14 }}>@UmrbekTeacher</div>
        </div>
      </div>
    </div>
  );

  // LADDER (level only — fallback to white for badges)
  if (style === "ladder" && kind === "level") {
    const idx = LEVELS.findIndex((l) => l.key === level);
    const bars = LEVELS.map((l, i) => ({ code: l.code, name: l.key.slice(0, 8), h: 60 + i * 34, state: i < idx ? "done" : i === idx ? "here" : "future" }));
    return (
      <div ref={cardRef} style={{ ...S, background: "linear-gradient(160deg,#143258,#0a1d38)", alignItems: "stretch", padding: "36px 26px 30px" }}>
        <div style={{ letterSpacing: 4, color: "#E9C072", fontSize: 11 }}>PREMIER · PTC</div>
        <div style={{ fontWeight: 700, fontSize: 26, marginTop: 10 }}>Your journey</div>
        <div style={{ color: "#9FC3EE", fontSize: 12, marginTop: 4 }}>You completed {level} ({li.code})</div>
        <div style={{ fontWeight: 700, fontSize: 24, marginTop: 8, fontFamily: "Georgia,serif" }}>{name}</div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 7, marginTop: 24, height: 230 }}>
          {bars.map((b, i) => {
            const bg = b.state === "done" ? "#1E4578" : b.state === "here" ? "linear-gradient(180deg,#F4D784,#D9A94A)" : "#1C3E6E";
            const col = b.state === "here" ? "#0f2c52" : b.state === "done" ? "#E9C072" : "#6f93c0";
            return (
              <div key={i} style={{ flex: 1, background: bg, height: b.h, borderRadius: "7px 7px 0 0", display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 10, position: "relative" }}>
                {b.state === "here" && <div style={{ position: "absolute", top: -30, background: "#fff", color: "#0f2c52", fontSize: 9, fontWeight: 700, padding: "4px 8px", borderRadius: 14, whiteSpace: "nowrap" }}>YOU ARE HERE</div>}
                <div style={{ fontWeight: 700, fontSize: 18, color: col }}>{b.code}</div>
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: "auto", textAlign: "center" }}>
          <div style={{ color: "#F4D784", fontWeight: 700, letterSpacing: 2, fontSize: 15 }}>KEEP CLIMBING →</div>
          <div style={{ color: "#7FA3CE", fontSize: 12, marginTop: 8 }}>@UmrbekTeacher</div>
        </div>
      </div>
    );
  }

  // fallback
  return <ShareCard style="white" kind={kind} student={student} level={level} badge={badge} cardRef={cardRef} />;
}

// global rank helper for cards
function rankOfGlobal(student) {
  try {
    if (!student || !window.__db) return "—";
    const ranked = window.__db.students.slice().sort((a, b) => b.balance - a.balance);
    const i = ranked.findIndex((s) => s.id === student.id);
    return i >= 0 ? `#${i + 1}` : "—";
  } catch { return "—"; }
}

// The carousel: swipe styles, download the chosen one
function CardCarousel({ kind, student, level, badge, onClose }) {
  const styles = kind === "level"
    ? [["white", "Clean"], ["ladder", "Journey"], ["ticket", "Ticket"], ["neon", "Neon"], ["holo", "Holo"]]
    : [["white", "Clean"], ["neon", "Neon"], ["holo", "Holo"], ["ticket", "Ticket"]];
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [imgUrl, setImgUrl] = useState(null); // generated PNG shown full-screen to save
  const ref = useRef(null);          // preview (scaled) — not captured
  const capRef = useRef(null);       // hidden full-size 360x640 node — this is what we capture
  const cur = styles[i][0];

  const dl = async () => {
    const node = capRef.current || ref.current;
    if (!node) return;
    setBusy(true);
    try {
      const fn = kind === "level" ? `${(student?.name || "card").replace(/\s+/g, "_")}_${level}.png` : `${(student?.name || "card").replace(/\s+/g, "_")}_${badge?.label || "badge"}.png`;
      const dataUrl = await makeCardPng(node);
      tryDownload(dataUrl, fn);           // works in normal browsers
      setImgUrl(dataUrl);                  // show overlay so Telegram users can long-press to save
    } catch (e) { alert("Couldn't make the image. Just screenshot the card instead 📸"); }
    setBusy(false);
  };

  // Full-screen image overlay: long-press to save (works inside Telegram)
  if (imgUrl) return (
    <div style={{ padding: 16, textAlign: "center" }}>
      <button onClick={() => setImgUrl(null)} style={{ ...linkBtn, marginBottom: 10 }}><ChevronLeft size={16} /> Back to styles</button>
      <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Press & hold the image → “Save to Gallery”</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 12 }}>If that doesn’t save it, just <b>screenshot this card</b> 📸</div>
      <img src={imgUrl} alt="Your card" style={{ width: "100%", maxWidth: 320, borderRadius: 16, boxShadow: "0 12px 34px rgba(0,0,0,.25)", display: "block", margin: "0 auto" }} />
      <div style={{ fontSize: 12, color: C.muted, marginTop: 14 }}>Then post it to your story & tag <b>@UmrbekTeacher</b> 🚀</div>
    </div>
  );

  return (
    <div style={{ padding: 20 }}>
      <button onClick={onClose} style={{ ...linkBtn, marginBottom: 10 }}><ChevronLeft size={16} /> Back</button>
      <div style={{ fontSize: 16, fontWeight: 500, textAlign: "center", marginBottom: 4 }}>Pick your card</div>
      <div style={{ fontSize: 12, color: C.muted, textAlign: "center", marginBottom: 14 }}>Swipe styles · tap Get image · save to your gallery</div>

      {/* preview scaled to fit */}
      <div style={{ display: "flex", justifyContent: "center" }}>
        <div style={{ width: 270, height: 480, overflow: "hidden", borderRadius: 18, boxShadow: "0 10px 30px rgba(0,0,0,.18)" }}>
          <div style={{ transform: "scale(0.75)", transformOrigin: "top left", width: 360, height: 640 }}>
            <ShareCard style={cur} kind={kind} student={student} level={level} badge={badge} cardRef={ref} />
          </div>
        </div>
      </div>

      {/* hidden full-size node for clean capture (not transformed) */}
      <div style={{ position: "absolute", left: -10000, top: 0, width: 360, height: 640, pointerEvents: "none" }} aria-hidden>
        <ShareCard style={cur} kind={kind} student={student} level={level} badge={badge} cardRef={capRef} />
      </div>

      {/* style dots */}
      <div style={{ display: "flex", justifyContent: "center", gap: 8, margin: "14px 0" }}>
        {styles.map(([s, lbl], k) => (
          <button key={s} onClick={() => setI(k)} style={{ border: `1px solid ${i === k ? C.accent : C.lineStrong}`, background: i === k ? C.accentBg : C.card, color: i === k ? C.accentInk : C.ink2, borderRadius: 20, padding: "6px 12px", fontSize: 12, fontWeight: 500, cursor: "pointer", fontFamily: "inherit" }}>{lbl}</button>
        ))}
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={() => setI((i - 1 + styles.length) % styles.length)} style={{ ...ghostBtn, flex: 1 }}>← Prev</button>
        <button onClick={dl} disabled={busy} style={{ ...solidBtn, flex: 2 }}>{busy ? "Making…" : "Get image"} <Download size={16} /></button>
        <button onClick={() => setI((i + 1) % styles.length)} style={{ ...ghostBtn, flex: 1 }}>Next →</button>
      </div>
      <div style={{ fontSize: 11, color: C.muted, marginTop: 12, textAlign: "center", lineHeight: 1.5 }}>Tip: if saving doesn’t work, just <b>screenshot the card</b> 📸 — then post it to your story & tag @UmrbekTeacher 🚀</div>
    </div>
  );
}

// Student Rewards section
function RewardsSection({ student, db, back }) {
  const [awards, setAwards] = useState(null);
  const [badgeTypes, setBadgeTypes] = useState([]);
  const [open, setOpen] = useState(null); // {kind, level, badge}

  useEffect(() => { (async () => {
    setAwards(await api.loadAwards(student.id));
    setBadgeTypes(await api.loadBadgeTypes());
  })(); }, [student.id]);

  if (open) return <CardCarousel {...open} student={student} onClose={() => setOpen(null)} />;
  if (!awards) return <div style={{ padding: 20 }}><Empty msg="Loading…" /></div>;

  const levelAwards = awards.filter((a) => a.type === "level");
  const badgeAwards = awards.filter((a) => a.type === "badge");
  const badgeOf = (key) => badgeTypes.find((b) => b.key === key);

  return (
    <div style={{ padding: 20 }}>
      <button onClick={back} style={{ ...linkBtn, marginBottom: 14 }}><ChevronLeft size={16} /> Back</button>
      <div style={{ fontSize: 18, fontWeight: 500 }}>My rewards</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 16 }}>Tap any reward to make a shareable card.</div>

      <div style={{ fontSize: 13, fontWeight: 600, color: C.accentInk, marginBottom: 8 }}>Level certificates</div>
      {levelAwards.length === 0 && <Empty msg="No level certificates yet. Finish a level to earn one!" />}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
        {levelAwards.map((a) => { const li = levelInfo(a.value);
          return (
            <div key={a.id} onClick={() => setOpen({ kind: "level", level: a.value })} style={{ ...glassCard, padding: 14, display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: C.amberBg, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, color: C.amberInk2, fontSize: 16 }}>{li.code}</div>
              <div style={{ flex: 1 }}><div style={{ fontSize: 14, fontWeight: 500 }}>{a.value} — complete</div><div style={{ fontSize: 11, color: C.muted }}>tap to share</div></div>
              <Download size={18} color={C.muted} />
            </div>
          );
        })}
      </div>

      <div style={{ fontSize: 13, fontWeight: 600, color: C.greenInk, marginBottom: 8 }}>Badges</div>
      {badgeAwards.length === 0 && <Empty msg="No badges yet." />}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 10 }}>
        {badgeAwards.map((a) => { const b = badgeOf(a.value);
          return (
            <div key={a.id} onClick={() => setOpen({ kind: "badge", badge: b || { label: a.value, key: a.value } })} style={{ ...glassCard, padding: 14, textAlign: "center", cursor: "pointer" }}>
              <div style={{ width: 44, height: 44, borderRadius: "50%", background: C.purpleBg, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 8px" }}><BadgeIcon name={b?.icon} color={C.purpleInk} /></div>
              <div style={{ fontSize: 13, fontWeight: 500 }}>{b?.label || a.value}</div>
              <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>tap to share</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// map badge icon name -> lucide icon we already import
function BadgeIcon({ name, color, size = 22 }) {
  const map = { flame: Flame, notebook: BookOpen, microphone: Mic, "calendar-check": CalendarCheck, coin: Coins, trophy: Trophy, book: BookOpen, users: Users, star: Star, rocket: Rocket };
  const I = map[name] || Award;
  return <I size={size} color={color} />;
}

// Admin: give awards
function AdminAwards({ db, me, refresh }) {
  const [groupId, setGroupId] = useState(db.groups[0]?.id || "");
  const [selected, setSelected] = useState({}); // {studentId: true}
  const [badgeTypes, setBadgeTypes] = useState([]);
  const [tab, setTab] = useState("level");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { (async () => setBadgeTypes(await api.loadBadgeTypes()))(); }, []);
  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2600); };

  const roster = db.students.filter((s) => s.group_id === groupId).sort((a, b) => a.name.localeCompare(b.name));
  const selectedIds = roster.filter((s) => selected[s.id]).map((s) => s.id);
  const allOn = roster.length > 0 && selectedIds.length === roster.length;

  const toggle = (id) => setSelected((p) => ({ ...p, [id]: !p[id] }));
  const toggleAll = () => { if (allOn) setSelected({}); else { const n = {}; roster.forEach((s) => (n[s.id] = true)); setSelected(n); } };

  const give = async (type, value) => {
    if (selectedIds.length === 0) { flash("Select at least one student"); return; }
    setBusy(true);
    const r = await api.giveAwardMany(selectedIds, type, value, me?.id);
    setBusy(false);
    flash(`Awarded to ${r.given}${r.already ? ` (${r.already} already had it)` : ""} ✓`);
    setSelected({});
    await refresh();
  };

  return (
    <div style={{ padding: 20 }}>
      <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 2 }}>Give awards</div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 14 }}>Pick a group, select students, then give a certificate or badge to all of them.</div>

      <Label>Group</Label>
      <Select value={groupId} onChange={(v) => { setGroupId(v); setSelected({}); }} opts={db.groups.map((g) => [g.id, `${g.name} · ${g.branch}`])} />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "14px 0 8px" }}>
        <span style={{ fontSize: 13, color: C.ink2 }}><b>{selectedIds.length}</b> selected</span>
        <button onClick={toggleAll} style={{ ...ghostBtnSm }}>{allOn ? "Clear all" : "Select all"}</button>
      </div>
      <div style={{ ...glassCard, overflow: "hidden", maxHeight: 230, overflowY: "auto", marginBottom: 16 }}>
        {roster.length === 0 && <Empty msg="No students in this group." />}
        {roster.map((s, i) => { const on = !!selected[s.id];
          return (
            <div key={s.id} onClick={() => toggle(s.id)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderBottom: i < roster.length - 1 ? `0.5px solid ${C.line}` : "none", cursor: "pointer", background: on ? C.accentBg : "transparent" }}>
              {on ? <SquareCheck size={19} color={C.accent} /> : <Square size={19} color={C.muted} />}
              <span style={{ flex: 1, fontSize: 14, fontWeight: on ? 600 : 400 }}>{s.name}</span>
              <span style={{ fontSize: 12, color: C.muted }}>{s.balance}</span>
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 6, background: "#EDECE6", padding: 3, borderRadius: 10, marginBottom: 14 }}>
        {[["level", "Level certificate"], ["badge", "Badge"]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} style={{ flex: 1, border: "none", borderRadius: 8, padding: "8px 0", cursor: "pointer", fontSize: 13, fontWeight: 500, background: tab === k ? C.card : "transparent", color: tab === k ? C.ink : C.ink2 }}>{l}</button>
        ))}
      </div>
      <div style={{ fontSize: 12, color: C.muted, marginBottom: 10 }}>Tap one to give it to the {selectedIds.length} selected student{selectedIds.length === 1 ? "" : "s"}.</div>

      {tab === "level" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {LEVELS.map((l) => (
            <button key={l.key} disabled={busy || selectedIds.length === 0} onClick={() => give("level", l.key)} style={{ ...glassCard, padding: 14, display: "flex", alignItems: "center", gap: 12, cursor: "pointer", border: "none", textAlign: "left", fontFamily: "inherit", opacity: selectedIds.length === 0 ? 0.5 : 1 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: C.amberBg, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, color: C.amberInk2 }}>{l.code}</div>
              <div style={{ flex: 1, fontSize: 14 }}>{l.key}</div>
              <Plus size={18} color={C.accentInk} />
            </button>
          ))}
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 10 }}>
          {badgeTypes.map((b) => (
            <button key={b.key} disabled={busy || selectedIds.length === 0} onClick={() => give("badge", b.key)} style={{ ...glassCard, padding: 14, textAlign: "center", cursor: "pointer", border: "none", fontFamily: "inherit", opacity: selectedIds.length === 0 ? 0.5 : 1 }}>
              <div style={{ width: 40, height: 40, borderRadius: "50%", background: C.purpleBg, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 8px" }}><BadgeIcon name={b.icon} color={C.purpleInk} /></div>
              <div style={{ fontSize: 13, fontWeight: 500 }}>{b.label}</div>
              <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>{b.description}</div>
            </button>
          ))}
        </div>
      )}
      {busy && <div style={{ fontSize: 12, color: C.muted, marginTop: 10, textAlign: "center" }}>Awarding…</div>}
      {toast && <Toast>{toast}</Toast>}
    </div>
  );
}


// Home badge row — quick view of earned badges
function HomeBadgeRow({ student, go }) {
  const [awards, setAwards] = useState([]);
  const [types, setTypes] = useState([]);
  useEffect(() => { (async () => {
    setAwards(await api.loadAwards(student.id));
    setTypes(await api.loadBadgeTypes());
  })(); }, [student.id]);
  const badges = awards.filter((a) => a.type === "badge");
  if (badges.length === 0) return null;
  const badgeOf = (key) => types.find((b) => b.key === key);
  return (
    <div onClick={() => go("rewards")} style={{ ...glassCard, padding: "12px 14px", marginTop: 4, cursor: "pointer" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 500 }}>My badges</span>
        <span style={{ fontSize: 11, color: C.accentInk }}>view all →</span>
      </div>
      <div style={{ display: "flex", gap: 10, overflowX: "auto" }}>
        {badges.slice(0, 8).map((a) => { const b = badgeOf(a.value);
          return <div key={a.id} title={b?.label} style={{ width: 40, height: 40, borderRadius: "50%", background: C.purpleBg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><BadgeIcon name={b?.icon} color={C.purpleInk} size={20} /></div>;
        })}
      </div>
    </div>
  );
}

// ---------------- shared UI ----------------
function BottomNav({ tab, setTab, items }) {
  return <div style={{ display: "flex", borderTop: `0.5px solid ${C.line}`, background: C.glass }}>{items.map(([k, label, Icon]) => { const active = tab === k;
    return <button key={k} onClick={() => setTab(k)} style={{ flex: 1, background: active ? C.purpleBg : "none", border: "none", padding: "11px 4px", cursor: "pointer", color: active ? C.purpleInk : C.muted, display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}><Icon size={20} /><span style={{ fontSize: 11 }}>{label}</span></button>;
  })}</div>;
}
function MiniTile({ icon: Icon, label, onClick, tint, tintInk }) { return <div onClick={onClick} style={{ ...glassCard, flex: 1, padding: 12, textAlign: "center", cursor: "pointer", background: tint || C.glass }}><Icon size={20} color={tintInk || C.muted} /><div style={{ fontSize: 11, marginTop: 3, color: tintInk || C.ink2 }}>{label}</div></div>; }
function Pill({ children, bg, ink, style }) { return <div style={{ display: "inline-block", background: bg, color: ink, fontSize: 12, padding: "5px 14px", borderRadius: 20, ...style }}>{children}</div>; }
function Stat({ label, value, tone }) { return <div style={{ flex: 1, background: C.glass, border: `0.5px solid ${C.glassLine}`, borderRadius: 12, padding: "12px 14px" }}><div style={{ fontSize: 12, color: C.muted, marginBottom: 4 }}>{label}</div><div style={{ fontSize: 20, fontWeight: 600, color: tone || C.ink }}>{value}</div></div>; }
function Label({ children }) { return <label style={{ display: "block", fontSize: 12, color: C.muted, marginBottom: 4 }}>{children}</label>; }
function Select({ value, onChange, opts }) { return <div style={{ position: "relative" }}><select value={value} onChange={(e) => onChange(e.target.value)} style={selectStyle}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select><ChevronDown size={16} color={C.muted} style={{ position: "absolute", right: 12, top: 12, pointerEvents: "none" }} /></div>; }
function Toast({ children }) { return <div style={{ position: "sticky", bottom: 8, marginTop: 14, background: C.greenInk, color: "#fff", padding: "12px 16px", borderRadius: 10, fontSize: 14, fontWeight: 500, display: "flex", alignItems: "center", gap: 8, justifyContent: "center" }}><Check size={16} /> {children}</div>; }
function Empty({ msg }) { return <div style={{ padding: "24px 16px", textAlign: "center", fontSize: 13, color: C.muted }}>{msg}</div>; }
function Center({ children }) { return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" }}>{children}</div>; }
function Spin() { return <style>{`.spin{animation:s 1s linear infinite}@keyframes s{to{transform:rotate(360deg)}}`}</style>; }

// helpers
const rankOf = (db, s) => db.students.filter((x) => x.group_id === s.group_id).sort((a, b) => b.balance - a.balance).findIndex((x) => x.id === s.id) + 1;
const initials = (n) => (n || "").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
const roleLabel = (r) => ({ owner: "Admin", admin: "Admin", teacher: "Teacher" }[r] || "Admin");
const fmtSom = (n) => (n || 0).toLocaleString("en-US").replace(/,/g, " ") + " so'm";
const fmtSomShort = (n) => n >= 1000000 ? (n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1) + "M" : n >= 1000 ? Math.round(n / 1000) + "K" : String(n || 0);
const ordinal = (d) => { const s = ["th", "st", "nd", "rd"], v = d % 100; return d + (s[(v - 20) % 10] || s[v] || s[0]); };
const fmtDate = (iso) => { if (!iso) return ""; const [y, m, d] = iso.split("-").map(Number); const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]; return `${M[m - 1]} ${d}, ${y}`; };
const fmtWhen = (ts) => { if (!ts) return ""; const d = new Date(ts); const days = Math.floor((Date.now() - d) / 86400000); if (days === 0) return "today"; if (days === 1) return "yesterday"; if (days < 7) return days + " days ago"; return fmtDate(ts.slice(0, 10)); };

const cardStyle = { background: C.card, border: `0.5px solid ${C.line}`, borderRadius: 12 };
const glassCard = { background: C.glass, border: `0.5px solid ${C.glassLine}`, borderRadius: 12 };
const inputStyle = { width: "100%", boxSizing: "border-box", background: C.card, border: `0.5px solid ${C.lineStrong}`, borderRadius: 8, padding: "10px 12px", fontSize: 14, color: C.ink, outline: "none", fontFamily: "inherit" };
const selectStyle = { ...inputStyle, appearance: "none", WebkitAppearance: "none", paddingRight: 34, cursor: "pointer" };
const solidBtn = { width: "100%", boxSizing: "border-box", background: C.ink, color: "#fff", border: "none", borderRadius: 10, padding: "12px", fontSize: 14, fontWeight: 500, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "inherit" };
const solidBtnSm = { background: C.ink, color: "#fff", border: "none", borderRadius: 8, padding: "8px 14px", fontSize: 13, fontWeight: 500, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5, fontFamily: "inherit" };
const ghostBtn = { background: C.card, color: C.ink2, border: `0.5px solid ${C.lineStrong}`, borderRadius: 10, padding: "12px", fontSize: 14, fontWeight: 500, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "inherit" };
const ghostBtnSm = { background: "none", border: `0.5px solid ${C.line}`, borderRadius: 8, padding: 8, cursor: "pointer", display: "inline-flex", alignItems: "center", fontFamily: "inherit" };
const linkBtn = { background: "none", border: "none", color: C.accentInk, fontSize: 13, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5, padding: 0, fontFamily: "inherit" };
const stepBtn = { background: C.card, border: `0.5px solid ${C.lineStrong}`, borderRadius: 8, width: 32, height: 38, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" };
