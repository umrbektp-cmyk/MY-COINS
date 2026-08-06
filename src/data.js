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

export const createGroup = (g) =>
  supabase.from("mc_groups").insert({ name: g.name, branch: g.branch, fee: g.fee ?? 0, due_day: g.dueDay ?? 5, payment_coin: g.paymentCoin ?? 5 }).select().single();

export const updateGroupFee = (id, fee, due_day) =>
  supabase.from("mc_groups").update({ fee, due_day }).eq("id", id);

export const renameGroup = (id, name, branch) =>
  supabase.from("mc_groups").update({ name, branch }).eq("id", id);

export const deleteGroup = (id) => supabase.from("mc_groups").delete().eq("id", id);

export const removeStudent = (id) => supabase.from("mc_students").delete().eq("id", id);

// send a Telegram push via the Netlify function (bot token stays server-side)
export async function notifyStudent(tgId, text) {
  if (!tgId) return;
  try {
    await fetch("/.netlify/functions/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tg_id: tgId, text }),
    });
  } catch (e) { /* notification failure never blocks the award */ }
}

export async function awardCoins(studentIds, amount, reason, note, awardedBy) {
  const rows = studentIds.map((sid) => ({ student_id: sid, amount, reason, note: note || null, awarded_by: awardedBy || null }));
  const { error } = await supabase.from("mc_ledger").insert(rows);
  if (error) throw error;
  for (const sid of studentIds) {
    const { data: s } = await supabase.from("mc_students").select("balance,month_coins,tg_id,name").eq("id", sid).single();
    if (!s) continue;
    const newBalance = s.balance + amount;
    await supabase.from("mc_students").update({
      balance: newBalance,
      month_coins: Math.max(0, s.month_coins + (amount > 0 ? amount : 0)),
    }).eq("id", sid);
    // ping the student in Telegram
    const emoji = amount >= 0 ? "🎉" : "⚠️";
    const verb = amount >= 0 ? `+${amount}` : `${amount}`;
    await notifyStudent(s.tg_id, `${emoji} <b>${verb} coins</b> — ${reason}\nYour balance: <b>${newBalance}</b>`);
  }
}

export const addReason = (label) => supabase.from("mc_reasons").insert({ label }).select().single();

export async function registerPayment(student, group, cycle, by) {
  const { error } = await supabase.from("mc_payments").insert({ student_id: student.id, cycle, amount: group.fee, collected_by: by || null });
  if (error) throw error;
  await awardCoins([student.id], group.payment_coin, "Payment on time", cycle, by);
}
export const undoPayment = (studentId, cycle) =>
  supabase.from("mc_payments").delete().eq("student_id", studentId).eq("cycle", cycle);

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
