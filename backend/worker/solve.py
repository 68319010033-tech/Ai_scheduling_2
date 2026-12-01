import json
import sys
import threading
import time
from collections import defaultdict
from ortools.sat.python import cp_model

LEADER_KEYWORDS = ("หัวหน้า", "ผู้บริหาร", "รองผู้อำนวยการ", "ผู้อำนวยการ", "leader", "head")
ACTIVITY_SUBJECT_IDS = {"30000-2002", "30000-2004"}
DAY_STRIDE = 100  # non-overlapping integer coordinate band per day


def is_leader_role(role: str) -> bool:
    r = str(role or "").lower()
    return any(kw in r for kw in LEADER_KEYWORDS)


def is_tuesday(day: str) -> bool:
    d = str(day or "").strip().lower()
    return d in {"tue", "tuesday", "อังคาร", "วันอังคาร", "2"}


def is_wednesday(day: str) -> bool:
    d = str(day or "").strip().lower()
    return d in {"wed", "wednesday", "พุธ", "วันพุธ", "3"}


def is_activity_subject(subject: dict) -> bool:
    if not subject:
        return False
    if str(subject.get("subject_id", "")) in ACTIVITY_SUBJECT_IDS:
        return True
    return "กิจกรรม" in str(subject.get("subject_name", ""))


def is_theory_room(room_type: str) -> bool:
    rt = str(room_type or "").strip().lower()
    return rt == "" or any(k in rt for k in ("theory", "ทฤษฎี", "บรรยาย", "สามัญ"))


def split_periods_into_blocks(total_periods: int) -> list[int]:
    if total_periods <= 0:
        return []
    if total_periods <= 4:
        return [total_periods]
    blocks = []
    remaining = total_periods
    while remaining > 4:
        chunk = 4 if remaining >= 7 else (remaining + 1) // 2
        blocks.append(chunk)
        remaining -= chunk
    if remaining > 0:
        blocks.append(remaining)
    return blocks


def solve_timetable(payload: dict) -> dict:
    tables = payload.get("tables") or {}
    timeslots = tables.get("timeslot") or []
    has_p11 = any(int(float(ts.get("period", 0) or 0)) == 11 for ts in timeslots)
    has_p12 = any(int(float(ts.get("period", 0) or 0)) > 11 for ts in timeslots)

    # Pass 1 (Strict P1-10 for groups that fit in <=45 slots, P1-11 only for overloaded groups like G1, P12=0):
    if has_p11 or has_p12:
        p11_tables = dict(tables)
        p11_tables["timeslot"] = [
            ts for ts in timeslots if int(float(ts.get("period", 0) or 0)) <= 11
        ]
        p11_payload = dict(payload)
        p11_payload["tables"] = p11_tables
        res = _solve_single_pass(p11_payload, polish_sec=1.0, restrict_non_overloaded_to_p10=True)
        if res["status"] in ("OPTIMAL", "FEASIBLE"):
            return res

        # Pass 2: Allow P1-11 for all groups (still P12=0) if tight teacher/room conflicts prevented Pass 1
        res2 = _solve_single_pass(p11_payload, polish_sec=1.0, restrict_non_overloaded_to_p10=False)
        if res2["status"] in ("OPTIMAL", "FEASIBLE"):
            return res2

        # Pass 3 fallback: Allow Period 12 only if Periods 1-11 is genuinely infeasible
        if has_p12:
            return _solve_single_pass(payload, polish_sec=1.0, restrict_non_overloaded_to_p10=False)
        return res2

    return _solve_single_pass(payload, polish_sec=1.0, restrict_non_overloaded_to_p10=False)


def _solve_single_pass(
    payload: dict,
    polish_sec: float = 1.0,
    restrict_non_overloaded_to_p10: bool = False,
) -> dict:
    started = time.perf_counter()

    tables = payload.get("tables") or {}
    decisions = payload.get("decisions") or {}
    rules = payload.get("rules") or {}
    seed = int(payload.get("seed") or 1)
    time_limit_sec = float(payload.get("timeLimitSec") or 60)
    num_workers = int(payload.get("numWorkers") or 4)

    teachers = tables.get("teacher") or []
    teaches = tables.get("teach") or []
    groups = tables.get("student_group") or []
    registers = tables.get("register") or []
    subjects = tables.get("subject") or []
    rooms = tables.get("room") or []
    timeslots = tables.get("timeslot") or []

    subjects_by_id = {str(s["subject_id"]): s for s in subjects if s.get("subject_id")}
    teachers_by_id = {str(t["teacher_id"]): t for t in teachers if t.get("teacher_id")}
    groups_by_id = {str(g["group_id"]): g for g in groups if g.get("group_id")}

    eligible_by_subject = defaultdict(list)
    for row in teaches:
        sid = str(row.get("subject_id", ""))
        tid = str(row.get("teacher_id", ""))
        if sid and tid and tid in teachers_by_id and tid not in eligible_by_subject[sid]:
            eligible_by_subject[sid].append(tid)

    # Group non-lunch timeslots by day and assign integer coordinates (day_idx * DAY_STRIDE + period)
    slots_by_day = defaultdict(list)
    day_order = []
    for ts in timeslots:
        ts_id = str(ts.get("timeslot_id", ""))
        if not ts_id:
            continue
        day = str(ts.get("day", ""))
        period = int(float(ts.get("period", 0)))
        if day not in slots_by_day:
            day_order.append(day)
        if period != 5:
            slots_by_day[day].append(
                {
                    "timeslot_id": ts_id,
                    "day": day,
                    "period": period,
                    "start": str(ts.get("start", "")),
                    "end": str(ts.get("end", "")),
                }
            )

    day_to_idx = {d: idx for idx, d in enumerate(day_order)}
    coord_to_slot = {}
    tue_p8_coords = []

    for day in day_order:
        slots_by_day[day].sort(key=lambda x: x["period"])
        d_idx = day_to_idx[day]
        for pos, s in enumerate(slots_by_day[day]):
            coord = d_idx * DAY_STRIDE + pos
            s["pos"] = pos
            s["coord"] = coord
            coord_to_slot[coord] = s
            if is_tuesday(day) and s["period"] == 8:
                tue_p8_coords.append(coord)

    # Precompute valid start coordinates per (length, wed_8_9_only, max_period).
    # Blocks may bridge cleanly across the Period 5 lunch break (P4 -> P6) with the same teacher & room.
    def build_valid_starts(length: int, wed_8_9_only: bool = False, max_period: int = 99) -> list[int]:
        starts = []
        for day in day_order:
            if wed_8_9_only and not is_wednesday(day):
                continue
            day_slots = slots_by_day[day]
            for i in range(len(day_slots) - length + 1):
                chunk = day_slots[i : i + length]
                if chunk[-1]["period"] > max_period:
                    continue
                contiguous_or_lunch = all(
                    (chunk[k]["period"] == chunk[k - 1]["period"] + 1)
                    or (chunk[k - 1]["period"] == 4 and chunk[k]["period"] == 6)
                    for k in range(1, length)
                )
                if contiguous_or_lunch:
                    if wed_8_9_only:
                        if not all(c["period"] in (8, 9) for c in chunk):
                            continue
                    starts.append(chunk[0]["coord"])
        return starts

    all_room_ids = [str(r["room_id"]) for r in rooms if r.get("room_id")]
    theory_room_ids = [
        str(r["room_id"]) for r in rooms if r.get("room_id") and is_theory_room(r.get("room_type", ""))
    ]
    lab_room_ids = [
        str(r["room_id"]) for r in rooms if r.get("room_id") and not is_theory_room(r.get("room_type", ""))
    ]
    theory_room_set = set(theory_room_ids)

    rule_room_type = bool(rules.get("room.type_match"))
    rule_leader_meeting = bool(rules.get("teacher.leader_meeting"))
    rule_homeroom = bool(rules.get("class.homeroom"))
    rule_activity_lock = bool(rules.get("time.activity_lock"))
    rule_shared_groups = bool(rules.get("class.shared_groups"))

    # Construct events from registrations + shared group decisions
    reg_by_subject = defaultdict(list)
    for reg in registers:
        gid = str(reg.get("group_id", ""))
        sid = str(reg.get("subject_id", ""))
        if gid in groups_by_id and sid in subjects_by_id:
            if gid not in reg_by_subject[sid]:
                reg_by_subject[sid].append(gid)

    shared_config = decisions.get("shared") or {} if rule_shared_groups else {}
    has_explicit_shared = any(bool(v) for v in shared_config.values()) if isinstance(shared_config, dict) else False
    events = []
    event_counter = 0

    for sid, reg_groups in reg_by_subject.items():
        subj = subjects_by_id[sid]
        theory = int(float(subj.get("theory") or 0))
        practice = int(float(subj.get("practice") or 0))
        total_periods = theory + practice
        if total_periods <= 0:
            continue

        assigned_groups = set()
        group_clusters = []

        raw_clusters = shared_config.get(sid) if isinstance(shared_config, dict) else None
        normalized_clusters = []
        if isinstance(raw_clusters, list) and raw_clusters:
            # Support both 2D [["G1","G2"]] and 1D ["G1","G2"] formats
            if all(isinstance(x, str) for x in raw_clusters):
                normalized_clusters = [raw_clusters]
            else:
                for item in raw_clusters:
                    if isinstance(item, list):
                        normalized_clusters.append(item)
                    elif isinstance(item, dict) and isinstance(item.get("groups"), list):
                        normalized_clusters.append(item["groups"])

        for cluster in normalized_clusters:
            valid_cluster = [str(g) for g in cluster if str(g) in reg_groups and str(g) not in assigned_groups]
            if len(valid_cluster) >= 2:
                group_clusters.append(valid_cluster)
                assigned_groups.update(valid_cluster)

        # If class.shared_groups is ON but no explicit clusters were submitted, auto-pair
        # multi-group subjects where eligible teachers < groups (or activity subjects)
        if rule_shared_groups and not has_explicit_shared and len(reg_groups) >= 2:
            elig_count = len(eligible_by_subject.get(sid, []))
            if elig_count < len(reg_groups) or is_activity_subject(subj):
                # Pair into groups of 2-3 (e.g. 2->[2], 3->[3], 4->[2,2])
                if len(reg_groups) <= 3:
                    group_clusters.append(list(reg_groups))
                    assigned_groups.update(reg_groups)
                else:
                    for i in range(0, len(reg_groups), 2):
                        chunk = reg_groups[i : i + 2]
                        group_clusters.append(chunk)
                        assigned_groups.update(chunk)

        for g in reg_groups:
            if g not in assigned_groups:
                group_clusters.append([g])

        eligible_teachers = eligible_by_subject.get(sid, [])
        if not eligible_teachers:
            return {
                "status": "INFEASIBLE",
                "elapsedMs": int((time.perf_counter() - started) * 1000),
                "rows": [],
                "events": [],
                "diagnosis": f"รายวิชา {sid} ({subj.get('subject_name', '')}) ไม่มีครูผู้สอนที่มีสิทธิ์ในตาราง teach",
            }

        is_act = rule_activity_lock and is_activity_subject(subj)

        for cluster in group_clusters:
            event_counter += 1
            events.append(
                {
                    "event_id": f"ev_{event_counter}",
                    "subject_id": sid,
                    "subject_name": str(subj.get("subject_name", "")),
                    "group_ids": cluster,
                    "theory": theory,
                    "practice": practice,
                    "total_periods": total_periods,
                    "eligible_teachers": eligible_teachers,
                    "kind": "activity" if is_act else "course",
                    "roomless": is_act,
                    "wed_8_9_only": is_act,
                }
            )

    if rule_homeroom:
        advisor_map = decisions.get("advisorMap") or {}
        for gid in groups_by_id:
            advisor_id = str(advisor_map.get(gid) or "")
            if not advisor_id or advisor_id not in teachers_by_id:
                return {
                    "status": "INFEASIBLE",
                    "elapsedMs": int((time.perf_counter() - started) * 1000),
                    "rows": [],
                    "events": [],
                    "diagnosis": f"เปิดใช้เงื่อนไขโฮมรูมแต่ไม่พบครูที่ปรึกษาที่ถูกต้องสำหรับกลุ่มเรียน {gid}",
                }
            event_counter += 1
            events.append(
                {
                    "event_id": f"ev_{event_counter}",
                    "subject_id": "HOMEROOM",
                    "subject_name": "กิจกรรมโฮมรูม",
                    "group_ids": [gid],
                    "theory": 1,
                    "practice": 0,
                    "total_periods": 1,
                    "eligible_teachers": [advisor_id],
                    "kind": "homeroom",
                    "roomless": True,
                    "wed_8_9_only": False,
                }
            )

    # Pre-flight mathematical bottleneck checks (instant pinpoint Thai diagnosis before CP-SAT)
    total_avail_slots = sum(len(slots_by_day[d]) for d in day_order)
    max_group_weekly = sum(min(10, len(slots_by_day[d])) for d in day_order)
    leader_ids_pre = {
        tid for tid, t in teachers_by_id.items() if is_leader_role(t.get("role", ""))
    }

    group_total_demand = defaultdict(int)
    teacher_forced_demand = defaultdict(int)
    total_room_demand = 0

    for ev in events:
        p = ev["total_periods"]
        for gid in ev["group_ids"]:
            group_total_demand[gid] += p
        if len(ev["eligible_teachers"]) == 1:
            teacher_forced_demand[ev["eligible_teachers"][0]] += p
        if not ev["roomless"]:
            total_room_demand += p

    for gid, load in group_total_demand.items():
        if load > max_group_weekly:
            g_name = str(groups_by_id[gid].get("group_name") or gid)
            return {
                "status": "INFEASIBLE",
                "elapsedMs": int((time.perf_counter() - started) * 1000),
                "rows": [],
                "events": [],
                "latePeriodNotices": [],
                "analytics": None,
                "diagnosis": (
                    f"กลุ่มเรียน {gid} ({g_name}) มีภาระเรียนรวม {load} คาบ/สัปดาห์ "
                    f"เกินความจุสูงสุดที่จัดได้ ({max_group_weekly} คาบ/สัปดาห์ ภายใต้เงื่อนไขไม่เกิน 10 คาบ/วัน)"
                ),
            }

    for tid, load in teacher_forced_demand.items():
        t_avail = total_avail_slots - (
            len(tue_p8_coords) if rule_leader_meeting and tid in leader_ids_pre else 0
        )
        if load > t_avail:
            t_name = str(teachers_by_id[tid].get("teacher_name") or tid)
            return {
                "status": "INFEASIBLE",
                "elapsedMs": int((time.perf_counter() - started) * 1000),
                "rows": [],
                "events": [],
                "latePeriodNotices": [],
                "analytics": None,
                "diagnosis": (
                    f"ครูผู้สอน {tid} ({t_name}) มีภาระสอนบังคับ {load} คาบ/สัปดาห์ "
                    f"เกินจำนวนคาบว่างที่สอนได้ทั้งหมด ({t_avail} คาบ/สัปดาห์)"
                ),
            }

    if all_room_ids and total_room_demand > len(all_room_ids) * total_avail_slots:
        return {
            "status": "INFEASIBLE",
            "elapsedMs": int((time.perf_counter() - started) * 1000),
            "rows": [],
            "events": [],
            "latePeriodNotices": [],
            "analytics": None,
            "diagnosis": (
                f"จำนวนคาบที่ต้องใช้ห้องเรียนรวม ({total_room_demand} คาบ) "
                f"เกินความจุห้องเรียนทั้งหมด ({len(all_room_ids)} ห้อง × {total_avail_slots} คาบ = {len(all_room_ids) * total_avail_slots} คาบ)"
            ),
        }

    # Expand events into contiguous session blocks
    p1_to_10_cap_pre = sum(
        1 for day in day_order for s in slots_by_day[day] if s["period"] <= 10
    )
    overloaded_groups = {
        gid for gid, load in group_total_demand.items() if load > p1_to_10_cap_pre
    }

    blocks = []
    starts_cache = {}

    for ev in events:
        # Groups that fit within Periods 1-10 (<=45 periods/week) are strictly kept within P1-10 in Pass 1
        allow_p11_for_ev = (not restrict_non_overloaded_to_p10) or any(
            gid in overloaded_groups for gid in ev["group_ids"]
        )
        max_p_for_ev = 99 if allow_p11_for_ev else 10

        lengths = split_periods_into_blocks(ev["total_periods"])
        for b_idx, length in enumerate(lengths):
            cache_key = (length, ev["wed_8_9_only"], max_p_for_ev)
            if cache_key not in starts_cache:
                starts_cache[cache_key] = build_valid_starts(
                    length, wed_8_9_only=ev["wed_8_9_only"], max_period=max_p_for_ev
                )
            valid_starts = starts_cache[cache_key]
            if not valid_starts:
                return {
                    "status": "INFEASIBLE",
                    "elapsedMs": int((time.perf_counter() - started) * 1000),
                    "rows": [],
                    "events": [],
                    "diagnosis": f"ไม่พบช่วงเวลาต่อเนื่อง {length} คาบที่รองรับวิชา {ev['subject_id']} (กลุ่ม {','.join(ev['group_ids'])})",
                }

            if ev["roomless"]:
                allowed_rooms = [None]
            else:
                if not all_room_ids:
                    return {
                        "status": "INFEASIBLE",
                        "elapsedMs": int((time.perf_counter() - started) * 1000),
                        "rows": [],
                        "events": [],
                        "diagnosis": "ไม่มีข้อมูลห้องเรียนในตาราง room",
                    }
                if rule_room_type:
                    if ev["practice"] == 0 and ev["theory"] > 0 and theory_room_ids:
                        allowed_rooms = theory_room_ids
                    elif ev["theory"] == 0 and ev["practice"] > 0 and lab_room_ids:
                        allowed_rooms = lab_room_ids
                    else:
                        allowed_rooms = all_room_ids
                else:
                    allowed_rooms = all_room_ids

            blocks.append(
                {
                    "block_id": f"{ev['event_id']}_b{b_idx}",
                    "event": ev,
                    "length": length,
                    "valid_starts": valid_starts,
                    "teachers": ev["eligible_teachers"],
                    "rooms": allowed_rooms,
                }
            )

    # Build fast interval-based CP-SAT model
    model = cp_model.CpModel()

    start_vars = []
    t_vars = {}  # (b_idx, tid) -> BoolVar
    r_vars = {}  # (b_idx, rid) -> BoolVar

    group_intervals = defaultdict(list)
    teacher_intervals = defaultdict(list)
    room_intervals = defaultdict(list)
    group_day_terms = defaultdict(list)
    event_day_terms = defaultdict(list)
    objective_terms = []

    leader_ids = {
        tid for tid, t in teachers_by_id.items() if is_leader_role(t.get("role", ""))
    }

    # Block Tuesday period 8 for leader teachers using a single fixed interval per leader
    if rule_leader_meeting and tue_p8_coords:
        for tid in leader_ids:
            for c in tue_p8_coords:
                teacher_intervals[tid].append(
                    model.NewFixedSizeIntervalVar(c, 1, f"leader_mtg_{tid}_{c}")
                )

    event_block_counts = defaultdict(int)
    for blk in blocks:
        event_block_counts[blk["event"]["event_id"]] += 1

    for b_idx, blk in enumerate(blocks):
        ev = blk["event"]
        length = blk["length"]
        valid_starts = blk["valid_starts"]

        s_var = model.NewIntVarFromDomain(
            cp_model.Domain.FromValues(valid_starts), f"s_{b_idx}"
        )
        start_vars.append(s_var)

        iv = model.NewFixedSizeIntervalVar(s_var, length, f"iv_{b_idx}")

        # Group no-overlap
        for gid in ev["group_ids"]:
            group_intervals[gid].append(iv)

        # Day indicator booleans (only for days present in valid_starts)
        days_in_domain = sorted({c // DAY_STRIDE for c in valid_starts})
        if len(days_in_domain) == 1:
            d_idx = days_in_domain[0]
            day_expr = d_idx
            for gid in ev["group_ids"]:
                group_day_terms[(gid, d_idx)].append(length)
            event_day_terms[(ev["event_id"], d_idx)].append(1)
        else:
            day_var = model.NewIntVarFromDomain(
                cp_model.Domain.FromValues(days_in_domain), f"d_{b_idx}"
            )
            day_expr = day_var
            model.AddDivisionEquality(day_var, s_var, DAY_STRIDE)
            day_bools = []
            for d_idx in days_in_domain:
                db = model.NewBoolVar(f"db_{b_idx}_{d_idx}")
                model.Add(day_var == d_idx).OnlyEnforceIf(db)
                model.Add(day_var != d_idx).OnlyEnforceIf(db.Not())
                day_bools.append(db)
                for gid in ev["group_ids"]:
                    group_day_terms[(gid, d_idx)].append(length * db)
                event_day_terms[(ev["event_id"], d_idx)].append(db)
            model.AddExactlyOne(day_bools)

        # Soft preference: pack classes into earlier empty slots first (P1-10),
        # strongly penalize Period 11, heavily penalize Period 12, and slightly prefer unbroken blocks.
        end_pos_expr = s_var - day_expr * DAY_STRIDE + (length - 1)
        objective_terms.append(-end_pos_expr)

        # Determine the highest actual period reachable by this block
        end_periods = [coord_to_slot[c + length - 1]["period"] for c in valid_starts]
        max_possible_end_p = max(end_periods)
        if max_possible_end_p >= 11:
            p10_max_pos = max(
                (coord_to_slot[c + length - 1]["pos"] for c in valid_starts if coord_to_slot[c + length - 1]["period"] <= 10),
                default=-1,
            )
            p11_used = model.NewBoolVar(f"p11_{b_idx}")
            model.Add(end_pos_expr <= p10_max_pos).OnlyEnforceIf(p11_used.Not())
            objective_terms.append(-20 * p11_used)
            if max_possible_end_p >= 12:
                p11_max_pos = max(
                    (coord_to_slot[c + length - 1]["pos"] for c in valid_starts if coord_to_slot[c + length - 1]["period"] <= 11),
                    default=-1,
                )
                p12_used = model.NewBoolVar(f"p12_{b_idx}")
                model.Add(end_pos_expr <= p11_max_pos).OnlyEnforceIf(p12_used.Not())
                objective_terms.append(-80 * p12_used)

        # Slight penalty (-2) when a block bridges across lunch (P4 -> P6) so CP-SAT prefers unbroken blocks unless needed
        lunch_bridge_starts = [
            c for c in valid_starts
            if coord_to_slot[c]["period"] <= 4 and coord_to_slot[c + length - 1]["period"] >= 6
        ]
        if lunch_bridge_starts and len(lunch_bridge_starts) < len(valid_starts):
            crosses_lunch = model.NewBoolVar(f"xl_{b_idx}")
            start_pos_expr = s_var - day_expr * DAY_STRIDE
            # A block crosses lunch iff it starts <= P4 (pos <= 3) AND ends >= P6 (pos >= 4)
            starts_am = model.NewBoolVar(f"am_{b_idx}")
            ends_pm = model.NewBoolVar(f"pm_{b_idx}")
            model.Add(start_pos_expr <= 3).OnlyEnforceIf(starts_am)
            model.Add(start_pos_expr >= 4).OnlyEnforceIf(starts_am.Not())
            model.Add(end_pos_expr >= 4).OnlyEnforceIf(ends_pm)
            model.Add(end_pos_expr <= 3).OnlyEnforceIf(ends_pm.Not())
            model.Add(crosses_lunch >= starts_am + ends_pm - 1)
            objective_terms.append(-2 * crosses_lunch)

        # Teacher assignment & no-overlap
        teachers_b = blk["teachers"]
        if len(teachers_b) == 1:
            teacher_intervals[teachers_b[0]].append(iv)
        else:
            b_t_vars = []
            for tid in teachers_b:
                tv = model.NewBoolVar(f"t_{b_idx}_{tid}")
                t_vars[(b_idx, tid)] = tv
                b_t_vars.append(tv)
                opt_iv = model.NewOptionalFixedSizeIntervalVar(
                    s_var, length, tv, f"tiv_{b_idx}_{tid}"
                )
                teacher_intervals[tid].append(opt_iv)
            model.AddExactlyOne(b_t_vars)

        # Room assignment & no-overlap (single room per block => guarantees first-period room rule!)
        rooms_b = blk["rooms"]
        if rooms_b == [None]:
            pass
        elif len(rooms_b) == 1:
            room_intervals[rooms_b[0]].append(iv)
        else:
            b_r_vars = []
            for rid in rooms_b:
                rv = model.NewBoolVar(f"r_{b_idx}_{rid}")
                r_vars[(b_idx, rid)] = rv
                b_r_vars.append(rv)
                opt_iv = model.NewOptionalFixedSizeIntervalVar(
                    s_var, length, rv, f"riv_{b_idx}_{rid}"
                )
                room_intervals[rid].append(opt_iv)
                if rule_room_type and ev["theory"] > 0 and ev["practice"] > 0 and rid in theory_room_set:
                    objective_terms.append(rv)
            model.AddExactlyOne(b_r_vars)

    # Native CP-SAT NoOverlap constraints
    for ivs in group_intervals.values():
        if len(ivs) > 1:
            model.AddNoOverlap(ivs)

    for ivs in teacher_intervals.values():
        if len(ivs) > 1:
            model.AddNoOverlap(ivs)

    for ivs in room_intervals.values():
        if len(ivs) > 1:
            model.AddNoOverlap(ivs)

    # Max 10 periods per group per day
    for terms in group_day_terms.values():
        model.Add(sum(terms) <= 10)

    # At most 1 block per event per day (protects first-period room rule across multi-block events)
    num_days = max(1, len(day_order))
    for (ev_id, _d_idx), terms in event_day_terms.items():
        if event_block_counts[ev_id] <= num_days and len(terms) > 1:
            model.Add(sum(terms) <= 1)

    if objective_terms:
        model.Maximize(sum(objective_terms))

    solver = cp_model.CpSolver()
    solver.parameters.random_seed = seed
    solver.parameters.max_time_in_seconds = time_limit_sec
    solver.parameters.num_search_workers = max(1, num_workers)

    # Once a feasible 0-conflict schedule is found, allow up to 1.5s of polish to
    # minimize late periods (P11/P12) while keeping total solve time well under 5s.
    class PolishCallback(cp_model.CpSolverSolutionCallback):
        def __init__(self, polish_sec: float = 1.5):
            super().__init__()
            self.polish_sec = polish_sec
            self._timer = None

        def on_solution_callback(self):
            if self._timer is None:
                self._timer = threading.Timer(self.polish_sec, self.StopSearch)
                self._timer.daemon = True
                self._timer.start()

        def cancel_timer(self):
            if self._timer is not None:
                self._timer.cancel()

    if objective_terms:
        cb = PolishCallback(polish_sec=min(polish_sec, max(0.5, time_limit_sec * 0.25)))
        try:
            status_code = solver.Solve(model, cb)
        finally:
            cb.cancel_timer()
    else:
        status_code = solver.Solve(model)
    elapsed_ms = int((time.perf_counter() - started) * 1000)

    status_map = {
        cp_model.OPTIMAL: "OPTIMAL",
        cp_model.FEASIBLE: "FEASIBLE",
        cp_model.INFEASIBLE: "INFEASIBLE",
        cp_model.MODEL_INVALID: "ERROR",
        cp_model.UNKNOWN: "UNKNOWN",
    }
    status_str = status_map.get(status_code, "UNKNOWN")

    if status_str not in ("OPTIMAL", "FEASIBLE"):
        diagnosis = (
            "โมเดล CP-SAT พิสูจน์แล้วว่าไม่สามารถจัดตารางให้ครบทุกเงื่อนไขพร้อมกันได้ กรุณาตรวจสอบภาระสอนครู ห้องเรียน หรือเงื่อนไขเสริมที่เปิดใช้งาน"
            if status_str == "INFEASIBLE"
            else "หมดเวลาการค้นหาก่อนพบคำตอบที่ยืนยันได้ กรุณาเพิ่มเวลาค้นหาหรือลดเงื่อนไขเสริมบางข้อ"
        )
        return {
            "status": status_str,
            "elapsedMs": elapsed_ms,
            "seed": seed,
            "rows": [],
            "events": [],
            "diagnosis": diagnosis,
        }

    # Extract rows & events
    result_rows = []
    result_events = []

    for b_idx, blk in enumerate(blocks):
        ev = blk["event"]
        start_coord = solver.Value(start_vars[b_idx])
        chosen_slots = [coord_to_slot[start_coord + k] for k in range(blk["length"])]
        day_name = chosen_slots[0]["day"]
        slot_ids = [s["timeslot_id"] for s in chosen_slots]
        periods = [s["period"] for s in chosen_slots]

        if len(blk["teachers"]) == 1:
            chosen_teacher = blk["teachers"][0]
        else:
            chosen_teacher = next(
                tid for tid in blk["teachers"] if solver.Value(t_vars[(b_idx, tid)]) == 1
            )

        if blk["rooms"] == [None]:
            chosen_room = None
        elif len(blk["rooms"]) == 1:
            chosen_room = blk["rooms"][0]
        else:
            chosen_room = next(
                rid for rid in blk["rooms"] if solver.Value(r_vars[(b_idx, rid)]) == 1
            )

        room_label = (
            "กิจกรรมโฮมรูม (ไม่ระบุห้อง)"
            if ev["kind"] == "homeroom"
            else ("กิจกรรมพัฒนาผู้เรียน (ไม่ระบุห้อง)" if chosen_room is None else chosen_room)
        )

        result_events.append(
            {
                "event_id": ev["event_id"],
                "block_id": blk["block_id"],
                "subject_id": ev["subject_id"],
                "subject_name": ev["subject_name"],
                "group_ids": ev["group_ids"],
                "teacher_id": chosen_teacher,
                "room_id": chosen_room,
                "room_label": room_label,
                "day": day_name,
                "timeslot_ids": slot_ids,
                "periods": periods,
                "kind": ev["kind"],
            }
        )

        for s_id in slot_ids:
            for gid in ev["group_ids"]:
                result_rows.append(
                    {
                        "group_id": gid,
                        "timeslot_id": s_id,
                        "subject_id": ev["subject_id"],
                        "teacher_id": chosen_teacher,
                        "room_id": chosen_room,
                        "room_label": room_label,
                        "event_id": ev["event_id"],
                        "kind": ev["kind"],
                    }
                )

    # Build structured Thai explanations whenever any group uses Period 11 or 12
    p1_to_10_capacity = sum(
        1
        for day in day_order
        for s in slots_by_day[day]
        if s["period"] <= 10
    )
    ts_period_by_id = {
        s["timeslot_id"]: s["period"]
        for day in day_order
        for s in slots_by_day[day]
    }
    group_rows = defaultdict(list)
    for r in result_rows:
        group_rows[r["group_id"]].append(r)

    late_period_notices = []
    for gid in groups_by_id:
        g_rows = group_rows.get(gid, [])
        if not g_rows:
            continue
        periods_used = [ts_period_by_id.get(r["timeslot_id"], 0) for r in g_rows]
        p11_count = sum(1 for p in periods_used if p == 11)
        p12_count = sum(1 for p in periods_used if p == 12)
        if p11_count == 0 and p12_count == 0:
            continue

        total_p = len(g_rows)
        g_name = str(groups_by_id[gid].get("group_name") or gid)
        max_p = max(periods_used)

        if total_p > p1_to_10_capacity:
            reason_code = "EXCEEDS_P10_WEEKLY_CAPACITY"
            if p12_count > 0:
                msg = (
                    f"กลุ่มเรียน {gid} ({g_name}) มีภาระเรียนรวม {total_p} คาบ/สัปดาห์ "
                    f"ซึ่งเกินความจุของคาบ 1–10 ({p1_to_10_capacity} คาบ/สัปดาห์ หลังหักพักกลางวันคาบ 5) "
                    f"ระบบจึงจัดลงคาบ 11 จำนวน {p11_count} คาบ และคาบ 12 จำนวน {p12_count} คาบ"
                )
            else:
                msg = (
                    f"กลุ่มเรียน {gid} ({g_name}) มีภาระเรียนรวม {total_p} คาบ/สัปดาห์ "
                    f"ซึ่งเกินความจุของคาบ 1–10 ({p1_to_10_capacity} คาบ/สัปดาห์ หลังหักพักกลางวันคาบ 5) "
                    f"ระบบจึงจำเป็นต้องจัดลงคาบ 11 จำนวน {p11_count} คาบ โดยแต่ละวันยังคงเรียนไม่เกิน 10 คาบ/วัน"
                )
        else:
            reason_code = "AVOID_CONFLICT_OR_CONTIGUOUS_BLOCK"
            if p12_count > 0:
                msg = (
                    f"กลุ่มเรียน {gid} ({g_name}) ใช้คาบ 11 จำนวน {p11_count} คาบ และคาบ 12 จำนวน {p12_count} คาบ "
                    f"เพื่อหลีกเลี่ยงการชนกันของครูผู้สอน/ห้องเรียน และคงคาบเรียนต่อเนื่องไม่ให้คร่อมพักกลางวันคาบ 5"
                )
            else:
                msg = (
                    f"กลุ่มเรียน {gid} ({g_name}) ใช้คาบ 11 จำนวน {p11_count} คาบ "
                    f"เพื่อหลีกเลี่ยงการชนกันของครูผู้สอน/ห้องเรียน และคงคาบเรียนต่อเนื่องไม่ให้คร่อมพักกลางวันคาบ 5 "
                    f"โดยแต่ละวันยังคงเรียนไม่เกิน 10 คาบ/วัน (คาบ 11 คือคาบเรียนที่ 10 ของวัน)"
                )

        late_period_notices.append(
            {
                "group_id": gid,
                "group_name": g_name,
                "totalPeriods": total_p,
                "p1to10Capacity": p1_to_10_capacity,
                "p11Count": p11_count,
                "p12Count": p12_count,
                "maxPeriodUsed": max_p,
                "reasonCode": reason_code,
                "message": msg,
            }
        )

    # Compute quantitative schedule quality KPIs (analytics)
    total_rows = len(result_rows)
    p11_total = sum(1 for r in result_rows if ts_period_by_id.get(r["timeslot_id"], 0) == 11)
    p12_total = sum(1 for r in result_rows if ts_period_by_id.get(r["timeslot_id"], 0) == 12)
    within_p10_pct = (
        round(((total_rows - p11_total - p12_total) / total_rows) * 100, 1)
        if total_rows > 0
        else 100.0
    )

    lunch_bridged_blocks = sum(
        1
        for ev_out in result_events
        if ev_out["periods"] and min(ev_out["periods"]) <= 4 and max(ev_out["periods"]) >= 6
    )

    # Room utilization (shared events counted once per room-slot)
    occupied_room_slots = set()
    for ev_out in result_events:
        if ev_out["room_id"]:
            for s_id in ev_out["timeslot_ids"]:
                occupied_room_slots.add((ev_out["room_id"], s_id))
    total_room_slots = len(all_room_ids) * total_avail_slots
    room_util_pct = (
        round((len(occupied_room_slots) / total_room_slots) * 100, 1)
        if total_room_slots > 0
        else 0.0
    )

    # Teacher workload distribution (shared events counted once)
    teacher_loads = defaultdict(int)
    for ev_out in result_events:
        if ev_out["teacher_id"]:
            teacher_loads[ev_out["teacher_id"]] += len(ev_out["timeslot_ids"])

    if teacher_loads:
        busiest_tid, busiest_load = max(teacher_loads.items(), key=lambda kv: kv[1])
        teacher_summary = {
            "activeTeachers": len(teacher_loads),
            "minPeriods": min(teacher_loads.values()),
            "avgPeriods": round(sum(teacher_loads.values()) / len(teacher_loads), 1),
            "maxPeriods": busiest_load,
            "busiestTeacherId": busiest_tid,
            "busiestTeacherName": str(teachers_by_id.get(busiest_tid, {}).get("teacher_name") or busiest_tid),
        }
    else:
        teacher_summary = {
            "activeTeachers": 0,
            "minPeriods": 0,
            "avgPeriods": 0.0,
            "maxPeriods": 0,
            "busiestTeacherId": None,
            "busiestTeacherName": None,
        }

    # Internal idle gaps per group (empty non-lunch slots strictly between first and last class of a day)
    ts_day_pos = {
        s["timeslot_id"]: (day, s["pos"])
        for day in day_order
        for s in slots_by_day[day]
    }
    total_internal_gaps = 0
    for gid, g_rows in group_rows.items():
        by_day = defaultdict(list)
        for r in g_rows:
            dp = ts_day_pos.get(r["timeslot_id"])
            if dp:
                by_day[dp[0]].append(dp[1])
        for positions in by_day.values():
            if len(positions) >= 2:
                span = max(positions) - min(positions) + 1
                total_internal_gaps += max(0, span - len(set(positions)))

    analytics = {
        "totalRows": total_rows,
        "totalBlocks": len(result_events),
        "withinP10Percent": within_p10_pct,
        "p11Rows": p11_total,
        "p12Rows": p12_total,
        "lunchBridgedBlocks": lunch_bridged_blocks,
        "roomUtilizationPercent": room_util_pct,
        "teacherLoad": teacher_summary,
        "groupGaps": {
            "totalInternalGaps": total_internal_gaps,
            "avgGapsPerGroup": round(total_internal_gaps / max(1, len(group_rows)), 1),
        },
    }

    return {
        "status": status_str,
        "elapsedMs": elapsed_ms,
        "seed": seed,
        "rows": result_rows,
        "events": result_events,
        "latePeriodNotices": late_period_notices,
        "analytics": analytics,
        "diagnosis": None,
    }


def main():
    raw = sys.stdin.read()
    payload = json.loads(raw)
    result = solve_timetable(payload)
    sys.stdout.write(json.dumps(result, ensure_ascii=False))
    sys.stdout.flush()


if __name__ == "__main__":
    main()
