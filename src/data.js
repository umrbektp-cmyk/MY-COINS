// All Supabase reads/writes live here. Screens call these; nothing else
// touches the database. Table names appear only in this file.
import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_KEY;

export const supabase = createClient(url, key);

// When an admin is "viewing as" a student, this blocks all student-side writes
// so nothing is ever saved as that student. Set via setReadOnly().
let READ_ONLY = false;
export function setReadOnly(v) { READ_ONLY = !!v; }
function blockedByReadOnly() { return READ_ONLY; }

export function currentCycle(d = new Date()) {
  const m = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];
  return `${m[d.getMonth()]} ${d.getFullYear()}`;
}
export const todayISO = () => new Date().toISOString().slice(0, 10);

export async function loadEverything() {
  const [groups, students, team, tg, reasons, ledger, payments, attendance, applications, history] =
    await Promise.all([
      supabase.from("mc_groups").select("*").order("name"),
      supabase.from("mc_students").select("*").order("name"),
      supabase.from("mc_team").select("*"),
      supabase.from("mc_teacher_groups").select("*"),
      supabase.from("mc_reasons").select("*").order("label"),
      supabase.from("mc_ledger").select("*").order("created_at", { ascending: false }),
      supabase.from("mc_payments").select("*"),
      supabase.from("mc_attendance").select("*").order("date", { ascending: false }),
      supabase.from("mc_applications").select("*"),
      supabase.from("mc_income_history").select("*").order("cycle"),
    ]);
  const bad = [groups, students, team, tg, reasons, ledger, payments, attendance, applications, history].find((r) => r.error);
  if (bad) throw bad.error;

  const byTeacher = {};
  tg.data.forEach((r) => { (byTeacher[r.teacher_id] = byTeacher[r.teacher_id] || []).push(r.group_id); });

  return {
    groups: groups.data,
    students: students.data,
    team: team.data.map((m) => ({ ...m, groupIds: byTeacher[m.id] || [] })),
    reasons: reasons.data.map((r) => r.label),
    reasonRows: reasons.data,
    ledger: ledger.data,
    payments: payments.data,
    attendance: attendance.data,
    applications: applications.data,
    history: history.data,
    cycle: currentCycle(),
  };
}

// Lean load for the student view: only the data ONE student's screens need,
// not the whole center. This is what makes the app open fast for students.
export async function loadForStudent(studentId, groupId) {
  const [groups, mates, reasons, myLedger, cyclePayments, groupAttendance, history] =
    await Promise.all([
      supabase.from("mc_groups").select("*").order("name"),
      // group roster (for leaderboard + rank) — only this student's group
      groupId ? supabase.from("mc_students").select("*").eq("group_id", groupId).order("name")
              : supabase.from("mc_students").select("*").eq("id", studentId),
      supabase.from("mc_reasons").select("*").order("label"),
      // only THIS student's coin history
      supabase.from("mc_ledger").select("*").eq("student_id", studentId).order("created_at", { ascending: false }),
      // payments only for the current cycle
      supabase.from("mc_payments").select("*").eq("cycle", currentCycle()),
      // attendance only for this student's group
      groupId ? supabase.from("mc_attendance").select("*").eq("group_id", groupId).order("date", { ascending: false })
              : Promise.resolve({ data: [] }),
      supabase.from("mc_income_history").select("*").order("cycle"),
    ]);
  const bad = [groups, mates, reasons, myLedger, cyclePayments, groupAttendance, history].find((r) => r && r.error);
  if (bad) throw bad.error;

  return {
    groups: groups.data,
    students: mates.data,
    team: [],
    reasons: reasons.data.map((r) => r.label),
    reasonRows: reasons.data,
    ledger: myLedger.data,
    payments: cyclePayments.data,
    attendance: groupAttendance.data,
    applications: [],
    history: history.data,
    cycle: currentCycle(),
  };
}

// Live auto-refresh. Calls onChange() whenever coins, students, payments,
// attendance, or join requests change on the server. Returns an unsubscribe fn.
export function subscribeToChanges(onChange) {
  let timer = null;
  const ping = () => { clearTimeout(timer); timer = setTimeout(onChange, 400); }; // debounce bursts
  const channel = supabase
    .channel("mc_live")
    .on("postgres_changes", { event: "*", schema: "public", table: "mc_ledger" }, ping)
    .on("postgres_changes", { event: "*", schema: "public", table: "mc_students" }, ping)
    .on("postgres_changes", { event: "*", schema: "public", table: "mc_payments" }, ping)
    .on("postgres_changes", { event: "*", schema: "public", table: "mc_attendance" }, ping)
    .on("postgres_changes", { event: "*", schema: "public", table: "mc_applications" }, ping)
    .subscribe();
  return () => { clearTimeout(timer); supabase.removeChannel(channel); };
}

export async function createGroup(g) {
  const res = await supabase.from("mc_groups").insert({ name: g.name, branch: g.branch, fee: g.fee ?? 0, due_day: g.dueDay ?? 5, payment_coin: g.paymentCoin ?? 5 }).select().single();
  if (!res.error) ownerAlert(`🏫 New group created: <b>${g.name}</b>${g.branch ? ` · ${g.branch}` : ""}`).catch(() => {});
  return res;
}

export const updateGroupFee = (id, fee, due_day) =>
  supabase.from("mc_groups").update({ fee, due_day }).eq("id", id);

export async function removeStudent(id) {
  // fetch name before deleting for the alert
  let nm = "A student";
  try { const { data } = await supabase.from("mc_students").select("name").eq("id", id).maybeSingle(); if (data?.name) nm = data.name; } catch {}
  const res = await supabase.from("mc_students").delete().eq("id", id);
  if (!res.error) ownerAlert(`🗑 Student removed: <b>${nm}</b>`).catch(() => {});
  return res;
}

// Move a student to another group — coins/balance and all history untouched.
export async function transferStudent(studentId, newGroupId) {
  const { data: s } = await supabase.from("mc_students").select("name,group_id").eq("id", studentId).maybeSingle();
  const res = await supabase.from("mc_students").update({ group_id: newGroupId }).eq("id", studentId);
  if (!res.error) {
    const [{ data: fromG }, { data: toG }] = await Promise.all([
      supabase.from("mc_groups").select("name").eq("id", s?.group_id).maybeSingle(),
      supabase.from("mc_groups").select("name").eq("id", newGroupId).maybeSingle(),
    ]);
    ownerAlert(`🔄 Student transferred: <b>${s?.name || "student"}</b>\n${fromG?.name || "?"} → ${toG?.name || "?"}`).catch(() => {});
  }
  return res;
}

export async function awardCoins(studentIds, amount, reason, note, awardedBy) {
  const rows = studentIds.map((sid) => ({ student_id: sid, amount, reason, note: note || null, awarded_by: awardedBy || null }));
  const { error } = await supabase.from("mc_ledger").insert(rows);
  if (error) throw error;
  const names = [];
  for (const sid of studentIds) {
    const { data: s } = await supabase.from("mc_students").select("balance,month_coins,tg_id,name").eq("id", sid).single();
    if (!s) continue;
    names.push(s.name);
    await supabase.from("mc_students").update({
      balance: s.balance + amount,
    }).eq("id", sid);
    // Notify via Telegram — but stay silent for quiz/practice rewards
    const silent = reason === "Quiz reward" || reason === "Practice reward";
    if (!silent && s.tg_id) notifyCoin(s.tg_id, s.name, amount, reason).catch(() => {});
  }
  // Owner alert — only for manual admin awards/docks (not quiz/practice, not payment coins which alert separately)
  const skipOwner = reason === "Quiz reward" || reason === "Practice reward" || reason === "Payment on time";
  if (!skipOwner && awardedBy) {
    const who = await actorName(awardedBy);
    const sign = amount >= 0 ? "➕" : "➖";
    const whoTo = names.length === 1 ? names[0] : `${names.length} students`;
    ownerAlert(`${sign} <b>${Math.abs(amount)}</b> coins ${amount >= 0 ? "awarded to" : "docked from"} ${whoTo}\nReason: ${reason}\nBy: ${who}`).catch(() => {});
  }
}

// Fire a Telegram message via the Netlify function. Best-effort; never blocks.
async function sendTelegram(tgId, text) {
  if (!tgId) return { ok: false, skipped: true };
  try {
    const res = await fetch("/.netlify/functions/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tg_id: tgId, text }),
    });
    return await res.json().catch(() => ({ ok: false }));
  } catch (e) { return { ok: false, error: String(e) }; }
}

// ---- Owner activity alerts ----
const OWNER_TG_ID = "960055324";
// Resolve an actor's display name from mc_team by id (best-effort).
async function actorName(byId) {
  if (!byId) return "Someone";
  try {
    const { data } = await supabase.from("mc_team").select("name").eq("id", byId).maybeSingle();
    return data?.name || "Staff";
  } catch { return "Staff"; }
}
// Send the owner an activity alert. Never blocks the action.
async function ownerAlert(text) {
  return sendTelegram(OWNER_TG_ID, `🔔 <b>Faoliyat</b>\n${text}`).catch(() => {});
}

async function notifyCoin(tgId, name, amount, reason) {
  let text;
  const r = (reason || "").toLowerCase();
  if (amount >= 0) {
    if (r.includes("payment on time") || (r.includes("payment") && !r.includes("undone"))) {
      // Payment confirmation
      text =
        `✅ <b>To‘lov qabul qilindi!</b>\n` +
        `Bu oy uchun to‘lovingiz muvaffaqiyatli ro‘yxatga olindi. Rahmat! 🙏\n` +
        `+${amount} tanga 🪙\n\n` +
        `<i>Payment received — your payment for this month has been recorded. Thank you!</i>`;
    } else {
      // Earning — celebrate
      text =
        `🎉 <b>+${amount}</b> coin${amount > 1 ? "s" : ""}!\n` +
        `${reason || ""}\n\n` +
        `Ajoyib! Shu zaylda davom eting. 💪\n` +
        `Great job — keep it up!`;
    }
  } else {
    const n = Math.abs(amount);
    let nudgeUz, nudgeEn;
    if (r.includes("pay") || r.includes("to‘lov") || r.includes("to'lov") || r.includes("tolov")) {
      // Late payment
      nudgeUz = "To‘lovni imkon qadar tezroq amalga oshiring — har kuni tangalar yechilishda davom etadi. 💳";
      nudgeEn = "Please make your payment as soon as possible — coins keep being deducted each day until you pay.";
    } else if (r.includes("absent") || r.includes("kel") || r.includes("attend") || r.includes("davomat")) {
      // Absence
      nudgeUz = "Darslarni qoldirmang! Muntazam qatnashing va tangalarni qaytadan yig‘ing. 📚";
      nudgeEn = "Don't miss classes! Attend regularly and earn your coins back.";
    } else {
      nudgeUz = "Xafa bo‘lmang — tangalarni qaytadan yig‘ishingiz mumkin. Darslarga qatnashing va vazifalarni bajaring. 💪";
      nudgeEn = "Don't worry — you can earn them back! Come to class and complete your tasks.";
    }
    text = `⚠️ <b>−${n}</b> coin${n > 1 ? "s" : ""}\n${reason || ""}\n\n${nudgeUz}\n${nudgeEn}`;
  }
  return sendTelegram(tgId, text);
}

export const addReason = (label) => supabase.from("mc_reasons").insert({ label }).select().single();

export async function registerPayment(student, group, cycle, by) {
  const { error } = await supabase.from("mc_payments").insert({ student_id: student.id, cycle, amount: group.fee, collected_by: by || null });
  if (error) throw error;
  // Reward only if recorded on or before the 15th of the month (today's date)
  const onTime = new Date().getDate() <= 15;
  const coins = onTime ? group.payment_coin : 0;
  if (coins > 0) {
    await awardCoins([student.id], coins, "Payment on time", cycle, by);
  } else {
    // Late: no coins, but still send a payment confirmation (no coin line)
    const { data: s } = await supabase.from("mc_students").select("tg_id").eq("id", student.id).maybeSingle();
    if (s?.tg_id) {
      sendTelegram(s.tg_id,
        `✅ <b>To‘lov qabul qilindi!</b>\nBu oy uchun to‘lovingiz ro‘yxatga olindi. Rahmat! 🙏\n\n<i>Payment received — recorded successfully. Thank you!</i>`
      ).catch(() => {});
    }
  }
  const who = await actorName(by);
  ownerAlert(`💰 Payment recorded: <b>${student.name}</b> · ${group.name}\nAmount: ${group.fee}${onTime ? "" : " · (late, no coins)"}\nBy: ${who}`).catch(() => {});
}

export async function undoPayment(studentId, cycle) {
  // find the group to know how many coins the payment gave
  const { data: s } = await supabase.from("mc_students").select("group_id,name").eq("id", studentId).single();
  let coin = 0;
  if (s) {
    const { data: g } = await supabase.from("mc_groups").select("payment_coin").eq("id", s.group_id).single();
    coin = g?.payment_coin || 0;
  }
  // delete the payment
  const { error } = await supabase.from("mc_payments").delete().eq("student_id", studentId).eq("cycle", cycle);
  if (error) throw error;
  // reverse the coins it granted
  if (coin > 0) await awardCoins([studentId], -coin, "Payment undone", cycle, null);
  ownerAlert(`↩️ <b>Payment UNDONE</b>: ${s?.name || "a student"} · ${cycle}\n(${coin} coins reversed)`).catch(() => {});
}

export async function saveAttendance(groupId, date, absentIds, by) {
  const { data: g } = await supabase.from("mc_groups").select("name").eq("id", groupId).maybeSingle();
  const who = await actorName(by);
  ownerAlert(`📋 Attendance saved: <b>${g?.name || "group"}</b> · ${date}\nAbsent: ${absentIds.length}\nBy: ${who}`).catch(() => {});
  const { data: ex } = await supabase.from("mc_attendance").select("id").eq("group_id", groupId).eq("date", date).maybeSingle();
  if (ex) return supabase.from("mc_attendance").update({ absent_ids: absentIds, taken_by: by || null }).eq("id", ex.id);
  return supabase.from("mc_attendance").insert({ group_id: groupId, date, absent_ids: absentIds, taken_by: by || null });
}

export const applyToGroup = (name, phone, groupId, tgId) =>
  supabase.from("mc_applications").insert({ name, phone, group_id: groupId, tg_id: tgId || null });

export async function approveApplication(ap) {
  const { error } = await supabase.from("mc_students").insert({ name: ap.name, phone: ap.phone, group_id: ap.group_id, tg_id: ap.tg_id });
  if (error) throw error;
  const { data: g } = await supabase.from("mc_groups").select("name").eq("id", ap.group_id).maybeSingle();
  const groupName = g?.name || "your group";
  // Notify the student they're in (best-effort)
  if (ap.tg_id) {
    sendTelegram(ap.tg_id, `✅ <b>Tabriklaymiz!</b>\nSiz <b>${groupName}</b> guruhiga qabul qilindingiz. Xush kelibsiz! 🎉`).catch(() => {});
  }
  // Owner alert — student added
  ownerAlert(`➕ Student added: <b>${ap.name}</b> → ${groupName}`).catch(() => {});
  return supabase.from("mc_applications").delete().eq("id", ap.id);
}
export const rejectApplication = (id) => supabase.from("mc_applications").delete().eq("id", id);

// ---------- Admin broadcast: message ALL students at once ----------
// Returns { sent, failed, total }. Runs in small batches to be gentle on Telegram.
export async function broadcastToAll(text) {
  const { data: students, error } = await supabase.from("mc_students").select("tg_id").not("tg_id", "is", null);
  if (error) throw error;
  const ids = (students || []).map((s) => s.tg_id).filter(Boolean);
  let sent = 0, failed = 0;
  const batchSize = 25;
  for (let i = 0; i < ids.length; i += batchSize) {
    const batch = ids.slice(i, i + batchSize);
    const results = await Promise.all(batch.map((id) => sendTelegram(id, text)));
    results.forEach((r) => { if (r && r.ok) sent++; else failed++; });
    if (i + batchSize < ids.length) await new Promise((r) => setTimeout(r, 350)); // avoid rate limits
  }
  return { sent, failed, total: ids.length };
}

export const removeTeamMember = (id) => supabase.from("mc_team").delete().eq("id", id);
export const createInvite = (role, code) => supabase.from("mc_invites").insert({ role, code }).select().single();
export async function setTeacherGroups(teacherId, groupIds) {
  await supabase.from("mc_teacher_groups").delete().eq("teacher_id", teacherId);
  if (groupIds.length) return supabase.from("mc_teacher_groups").insert(groupIds.map((g) => ({ teacher_id: teacherId, group_id: g })));
}

// resolve who is opening the app, by Telegram id
export async function whoAmI(tgId) {
  if (!tgId) return { role: "guest" };
  const { data: t } = await supabase.from("mc_team").select("*").eq("tg_id", tgId).maybeSingle();
  if (t) return { role: t.role, member: t };
  const { data: s } = await supabase.from("mc_students").select("*").eq("tg_id", tgId).maybeSingle();
  if (s) return { role: "student", student: s };
  return { role: "guest" };
}

// ============================================================
// EARN COIN — quiz data
// ============================================================

// Load stages, rooms, questions, and this student's progress in one batch.
export async function loadQuiz(studentId) {
  const [stages, rooms, questions, progress] = await Promise.all([
    supabase.from("mc_quiz_stages").select("*").order("sort_order"),
    supabase.from("mc_quiz_rooms").select("*").order("sort_order"),
    supabase.from("mc_questions").select("*").order("sort_order"),
    studentId
      ? supabase.from("mc_quiz_progress").select("*").eq("student_id", studentId)
      : Promise.resolve({ data: [] }),
  ]);
  const bad = [stages, rooms, questions, progress].find((r) => r && r.error);
  if (bad) throw bad.error;
  return {
    stages: stages.data || [],
    rooms: rooms.data || [],
    questions: questions.data || [],
    progress: progress.data || [],
  };
}

// ---- admin: stages & rooms ----
export const createStage = (level, title, sortOrder) =>
  supabase.from("mc_quiz_stages").insert({ level, title, sort_order: sortOrder ?? 0 }).select().single();
export const updateStage = (id, patch) =>
  supabase.from("mc_quiz_stages").update(patch).eq("id", id);
export const deleteStage = (id) =>
  supabase.from("mc_quiz_stages").delete().eq("id", id);

export const createRoom = (stageId, number, title, sortOrder) =>
  supabase.from("mc_quiz_rooms").insert({ stage_id: stageId, number, title: title || null, sort_order: sortOrder ?? number }).select().single();
export const updateRoom = (id, patch) =>
  supabase.from("mc_quiz_rooms").update(patch).eq("id", id);
export const deleteRoom = (id) =>
  supabase.from("mc_quiz_rooms").delete().eq("id", id);

// ---- admin: questions ----
export const createQuestion = (q) =>
  supabase.from("mc_questions").insert({
    room_id: q.roomId, question: q.question,
    option_a: q.a, option_b: q.b, option_c: q.c, option_d: q.d,
    correct: q.correct, sort_order: q.sortOrder ?? 0,
  }).select().single();

export const updateQuestion = (id, patch) =>
  supabase.from("mc_questions").update(patch).eq("id", id);
export const deleteQuestion = (id) =>
  supabase.from("mc_questions").delete().eq("id", id);

// Bulk insert questions (from CSV/paste or AI-gen). rows already shaped for the table.
export async function bulkAddQuestions(roomId, rows) {
  const payload = rows.map((r, i) => ({
    room_id: roomId, question: r.question,
    option_a: r.a, option_b: r.b, option_c: r.c, option_d: r.d,
    correct: r.correct, sort_order: i,
  }));
  const { error } = await supabase.from("mc_questions").insert(payload);
  if (error) throw error;
}

// ---- student: finishing a room (PHASE A — coins mocked client-side) ----
// Records progress and, on FIRST completion, grants 1 coin per correct answer.
// NOTE: this is the temporary client-side version. Phase B moves the coin
// grant into a Netlify function so it can't be cheated.
export async function finishRoom(studentId, roomId, correctCount, totalQ) {
  if (blockedByReadOnly()) return { paid: 0, firstTime: false };
  const { data: existing } = await supabase
    .from("mc_quiz_progress").select("*")
    .eq("student_id", studentId).eq("room_id", roomId).maybeSingle();

  const firstTime = !existing || !existing.completed;
  const coinsToPay = firstTime ? Math.floor(correctCount / 2) : 0; // 0.5 coin/correct → whole coins; no coins on redo

  if (existing) {
    await supabase.from("mc_quiz_progress").update({
      completed: true,
      coins_earned: existing.coins_earned + coinsToPay,
      best_score: Math.max(existing.best_score, correctCount),
      total_q: totalQ,
      updated_at: new Date().toISOString(),
    }).eq("id", existing.id);
  } else {
    await supabase.from("mc_quiz_progress").insert({
      student_id: studentId, room_id: roomId, completed: true,
      coins_earned: coinsToPay, best_score: correctCount, total_q: totalQ,
    });
  }

  if (coinsToPay > 0) {
    await awardCoins([studentId], coinsToPay, "Quiz reward", `Room quiz · ${correctCount}/${totalQ}`, null);
  }

  // Congrats notification on first completion (best-effort, separate from silent quiz-reward)
  if (firstTime) {
    try {
      const [{ data: st }, { data: rm }] = await Promise.all([
        supabase.from("mc_students").select("tg_id").eq("id", studentId).maybeSingle(),
        supabase.from("mc_quiz_rooms").select("title").eq("id", roomId).maybeSingle(),
      ]);
      if (st?.tg_id) {
        const roomName = rm?.title || "the room";
        sendTelegram(st.tg_id,
          `🏆 <b>Tabriklaymiz!</b>\nSiz "<b>${roomName}</b>" xonasini tugatdingiz!\n${correctCount}/${totalQ} to‘g‘ri · +${coinsToPay} tanga 🪙\n\nDavom eting — keyingi xona sizni kutmoqda! 🚀\nGreat work — keep going to the next room!`
        ).catch(() => {});
      }
    } catch (e) { /* ignore */ }
  }
  return { paid: coinsToPay, firstTime };
}

// ============================================================
// FREESTYLE PRACTICE
// ============================================================
export async function loadPractice(studentId) {
  const [topics, questions, progress] = await Promise.all([
    supabase.from("mc_practice_topics").select("*").order("sort_order"),
    supabase.from("mc_practice_questions").select("*").order("sort_order"),
    studentId
      ? supabase.from("mc_practice_progress").select("*").eq("student_id", studentId)
      : Promise.resolve({ data: [] }),
  ]);
  const bad = [topics, questions, progress].find((r) => r && r.error);
  if (bad) throw bad.error;
  return {
    topics: topics.data || [],
    questions: questions.data || [],
    progress: progress.data || [],
  };
}

// finishing a practice topic — coins first time only, no coins on redo
export async function finishPractice(studentId, topicId, correctCount, totalQ) {
  const { data: existing } = await supabase
    .from("mc_practice_progress").select("*")
    .eq("student_id", studentId).eq("topic_id", topicId).maybeSingle();
  const firstTime = !existing || !existing.completed;
  const coinsToPay = firstTime ? correctCount : 0;
  if (existing) {
    await supabase.from("mc_practice_progress").update({
      completed: true,
      coins_earned: existing.coins_earned + coinsToPay,
      best_score: Math.max(existing.best_score, correctCount),
      total_q: totalQ,
      updated_at: new Date().toISOString(),
    }).eq("id", existing.id);
  } else {
    await supabase.from("mc_practice_progress").insert({
      student_id: studentId, topic_id: topicId, completed: true,
      coins_earned: coinsToPay, best_score: correctCount, total_q: totalQ,
    });
  }
  if (coinsToPay > 0) {
    await awardCoins([studentId], coinsToPay, "Practice reward", `Practice · ${correctCount}/${totalQ}`, null);
  }
  return { paid: coinsToPay, firstTime };
}

// ============================================================
// COIN SYSTEM UPDATES
// ============================================================

// ---------- Reasons with coin values ----------
export const addReasonFull = (label, coinValue, category) =>
  supabase.from("mc_reasons").insert({ label, coin_value: coinValue || 0, category: category || null }).select().single();
export const updateReason = (id, patch) =>
  supabase.from("mc_reasons").update(patch).eq("id", id);
export const deleteReason = (id) =>
  supabase.from("mc_reasons").delete().eq("id", id);

// ---------- Global leaderboard ----------
// Returns top N students across ALL groups by all-time balance,
// plus the given student's own global rank.
export async function loadGlobalRank(studentId, topN = 50) {
  const { data, error } = await supabase
    .from("mc_students").select("id,name,balance,group_id")
    .order("balance", { ascending: false });
  if (error) throw error;
  const ranked = (data || []).map((s, i) => ({ ...s, rank: i + 1 }));
  const me = ranked.find((s) => s.id === studentId) || null;
  return { top: ranked.slice(0, topN), me, total: ranked.length };
}

// ---------- Auction ----------
export async function loadAuction(studentId) {
  const [settings, products, likes, comments] = await Promise.all([
    supabase.from("mc_auction_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("mc_auction_products").select("*").order("sort_order"),
    supabase.from("mc_auction_likes").select("*"),
    supabase.from("mc_auction_comments").select("*").order("created_at"),
  ]);
  const bad = [settings, products, likes, comments].find((r) => r && r.error);
  if (bad) throw bad.error;
  return {
    settings: settings.data || { auction_date: null, note: null },
    products: products.data || [],
    likes: likes.data || [],
    comments: comments.data || [],
    myLikes: (likes.data || []).filter((l) => l.student_id === studentId).map((l) => l.product_id),
  };
}
export const setAuctionSettings = (date, note) =>
  supabase.from("mc_auction_settings").update({ auction_date: date || null, note: note || null, updated_at: new Date().toISOString() }).eq("id", 1);
export const addAuctionProduct = (p) =>
  supabase.from("mc_auction_products").insert({ name: p.name, description: p.description || null, start_coins: p.startCoins || 0, sort_order: p.sortOrder || 0 }).select().single();
export const updateAuctionProduct = (id, patch) =>
  supabase.from("mc_auction_products").update(patch).eq("id", id);
export const deleteAuctionProduct = (id) =>
  supabase.from("mc_auction_products").delete().eq("id", id);
export async function toggleAuctionLike(productId, studentId, liked) {
  if (blockedByReadOnly()) return { data: null };
  if (liked) return supabase.from("mc_auction_likes").delete().eq("product_id", productId).eq("student_id", studentId);
  return supabase.from("mc_auction_likes").insert({ product_id: productId, student_id: studentId });
}
export const addAuctionComment = (productId, studentId, text) => blockedByReadOnly() ? Promise.resolve({ data: null }) :
  supabase.from("mc_auction_comments").insert({ product_id: productId, student_id: studentId, text }).select().single();
export const deleteAuctionComment = (id) =>
  supabase.from("mc_auction_comments").delete().eq("id", id);

// ---------- Anti-cheat: abandon a room/topic (locks it at 0 coins) ----------
// Called when a student leaves a quiz before finishing. Marks the room done
// with 0 coins so it can't be retried for coins.
export async function abandonRoom(studentId, roomId, totalQ) {
  if (blockedByReadOnly()) return;
  const { data: existing } = await supabase
    .from("mc_quiz_progress").select("id,completed").eq("student_id", studentId).eq("room_id", roomId).maybeSingle();
  if (existing?.completed) return; // already done, nothing to lock
  if (existing) {
    await supabase.from("mc_quiz_progress").update({ completed: true, coins_earned: 0, best_score: 0, total_q: totalQ, updated_at: new Date().toISOString() }).eq("id", existing.id);
  } else {
    await supabase.from("mc_quiz_progress").insert({ student_id: studentId, room_id: roomId, completed: true, coins_earned: 0, best_score: 0, total_q: totalQ });
  }
}
export async function abandonPractice(studentId, topicId, totalQ) {
  if (blockedByReadOnly()) return;
  const { data: existing } = await supabase
    .from("mc_practice_progress").select("id,completed").eq("student_id", studentId).eq("topic_id", topicId).maybeSingle();
  if (existing?.completed) return;
  if (existing) {
    await supabase.from("mc_practice_progress").update({ completed: true, coins_earned: 0, best_score: 0, total_q: totalQ, updated_at: new Date().toISOString() }).eq("id", existing.id);
  } else {
    await supabase.from("mc_practice_progress").insert({ student_id: studentId, topic_id: topicId, completed: true, coins_earned: 0, best_score: 0, total_q: totalQ });
  }
}

// ============================================================
// VOCABULARY SECTION (test — coins OFF via VOCAB_COINS flag)
// ============================================================
export const VOCAB_COINS = false; // flip to true after the test week

// Load the vocab book for a student's group (if any), with units, words, progress.
export async function loadVocab(studentId, groupId) {
  const { data: book } = await supabase
    .from("mc_vocab_books").select("*").eq("group_id", groupId).maybeSingle();
  if (!book) return { book: null, units: [], words: [], progress: [] };
  const [units, words, progress] = await Promise.all([
    supabase.from("mc_vocab_units").select("*").eq("book_id", book.id).order("sort_order"),
    supabase.from("mc_vocab_words").select("*"),
    supabase.from("mc_vocab_progress").select("*").eq("student_id", studentId),
  ]);
  const unitIds = (units.data || []).map((u) => u.id);
  return {
    book,
    units: units.data || [],
    words: (words.data || []).filter((w) => unitIds.includes(w.unit_id)),
    progress: progress.data || [],
  };
}

async function upsertVocabProgress(studentId, unitId, patch) {
  const { data: ex } = await supabase.from("mc_vocab_progress")
    .select("id").eq("student_id", studentId).eq("unit_id", unitId).maybeSingle();
  if (ex) return supabase.from("mc_vocab_progress").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", ex.id);
  return supabase.from("mc_vocab_progress").insert({ student_id: studentId, unit_id: unitId, ...patch });
}

export const markVocabMet = (studentId, unitId) => blockedByReadOnly() ? Promise.resolve() : upsertVocabProgress(studentId, unitId, { met: true });
export async function finishVocabKnow(studentId, unitId, score, total) {
  if (blockedByReadOnly()) return { paid: 0 };
  await upsertVocabProgress(studentId, unitId, { known: true, best_score: score });
  return { paid: 0 }; // coins off during test
}
export async function submitVocabSentence(studentId, wordId, text, unitId, allWordsDone) {
  if (blockedByReadOnly()) return { ok: false, readOnly: true };
  await supabase.from("mc_vocab_sentences").insert({ student_id: studentId, word_id: wordId, text });
  if (allWordsDone) await upsertVocabProgress(studentId, unitId, { used: true });
  return { ok: true };
}

// ============================================================
// AWARDS: rank cards (levels) + badges
// ============================================================
export async function loadBadgeTypes() {
  const { data } = await supabase.from("mc_badge_types").select("*").order("sort_order");
  return data || [];
}
export async function loadAwards(studentId) {
  const { data } = await supabase.from("mc_awards").select("*").eq("student_id", studentId).order("created_at", { ascending: false });
  return data || [];
}
export async function loadAllAwards() {
  const { data } = await supabase.from("mc_awards").select("*");
  return data || [];
}
export async function giveAward(studentId, type, value, by) {
  // avoid exact duplicate (same student+type+value)
  const { data: ex } = await supabase.from("mc_awards").select("id").eq("student_id", studentId).eq("type", type).eq("value", value).maybeSingle();
  if (ex) return { ok: true, already: true };
  const { error } = await supabase.from("mc_awards").insert({ student_id: studentId, type, value, awarded_by: by || null });
  if (error) throw error;
  // notify the student
  const { data: s } = await supabase.from("mc_students").select("tg_id,name").eq("id", studentId).maybeSingle();
  if (s?.tg_id) {
    const what = type === "level" ? `${value} level certificate` : "a new badge";
    sendTelegram(s.tg_id, `🏅 <b>Congratulations!</b>\nYou earned ${what}!\nOpen the app → Rewards to see and share it. 🎉`).catch(() => {});
  }
  // owner alert
  ownerAlert(`🏅 Award given: <b>${s?.name || "student"}</b> · ${type} · ${value}`).catch(() => {});
  return { ok: true };
}
export async function removeAward(id) {
  return supabase.from("mc_awards").delete().eq("id", id);
}

export async function giveAwardMany(studentIds, type, value, by) {
  let given = 0, already = 0;
  for (const sid of studentIds) {
    const r = await giveAward(sid, type, value, by);
    if (r.already) already++; else given++;
  }
  return { given, already, total: studentIds.length };
}
