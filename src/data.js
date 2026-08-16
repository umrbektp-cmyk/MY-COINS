// All Supabase reads/writes live here. Screens call these; nothing else
// touches the database. Table names appear only in this file.
import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_KEY;

export const supabase = createClient(url, key);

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
    ledger: ledger.data,
    payments: payments.data,
    attendance: attendance.data,
    applications: applications.data,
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

export const createGroup = (g) =>
  supabase.from("mc_groups").insert({ name: g.name, branch: g.branch, fee: g.fee ?? 0, due_day: g.dueDay ?? 5, payment_coin: g.paymentCoin ?? 5 }).select().single();

export const updateGroupFee = (id, fee, due_day) =>
  supabase.from("mc_groups").update({ fee, due_day }).eq("id", id);

export const removeStudent = (id) => supabase.from("mc_students").delete().eq("id", id);

export async function awardCoins(studentIds, amount, reason, note, awardedBy) {
  const rows = studentIds.map((sid) => ({ student_id: sid, amount, reason, note: note || null, awarded_by: awardedBy || null }));
  const { error } = await supabase.from("mc_ledger").insert(rows);
  if (error) throw error;
  for (const sid of studentIds) {
    const { data: s } = await supabase.from("mc_students").select("balance,month_coins").eq("id", sid).single();
    if (!s) continue;
    await supabase.from("mc_students").update({
      balance: s.balance + amount,
      month_coins: Math.max(0, s.month_coins + (amount > 0 ? amount : 0)),
    }).eq("id", sid);
  }
}

export const addReason = (label) => supabase.from("mc_reasons").insert({ label }).select().single();

export async function registerPayment(student, group, cycle, by) {
  const { error } = await supabase.from("mc_payments").insert({ student_id: student.id, cycle, amount: group.fee, collected_by: by || null });
  if (error) throw error;
  await awardCoins([student.id], group.payment_coin, "Payment on time", cycle, by);
}

export async function undoPayment(studentId, cycle) {
  // find the group to know how many coins the payment gave
  const { data: s } = await supabase.from("mc_students").select("group_id").eq("id", studentId).single();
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
}

export async function saveAttendance(groupId, date, absentIds, by) {
  const { data: ex } = await supabase.from("mc_attendance").select("id").eq("group_id", groupId).eq("date", date).maybeSingle();
  if (ex) return supabase.from("mc_attendance").update({ absent_ids: absentIds, taken_by: by || null }).eq("id", ex.id);
  return supabase.from("mc_attendance").insert({ group_id: groupId, date, absent_ids: absentIds, taken_by: by || null });
}

export const applyToGroup = (name, phone, groupId, tgId) =>
  supabase.from("mc_applications").insert({ name, phone, group_id: groupId, tg_id: tgId || null });

export async function approveApplication(ap) {
  const { error } = await supabase.from("mc_students").insert({ name: ap.name, phone: ap.phone, group_id: ap.group_id, tg_id: ap.tg_id });
  if (error) throw error;
  return supabase.from("mc_applications").delete().eq("id", ap.id);
}
export const rejectApplication = (id) => supabase.from("mc_applications").delete().eq("id", id);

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
  const { data: existing } = await supabase
    .from("mc_quiz_progress").select("*")
    .eq("student_id", studentId).eq("room_id", roomId).maybeSingle();

  const firstTime = !existing || !existing.completed;
  const coinsToPay = firstTime ? correctCount : 0; // no coins on redo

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
