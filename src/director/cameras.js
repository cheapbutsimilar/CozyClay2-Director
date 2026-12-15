import { Box3, Ray, Vector3 } from "three";
import { objectFootprintBounds } from "../scene-objects.js";
import { aimAngles } from "../camera-follow.js";
import { seedFrom, HANDHELD_LEVELS } from "../camera-presets-cinema.js";
import { lensPresetResult } from "../lens-presets.js";
import { createShot } from "../cuts.js";
import { normalizeStableItems } from "../stable-items.js";
import { standingHeight } from "../lowvis/studio/figure.js";

const scope = "2.39:1", wide = "16:9";
// distance, camera height, target height and angle from the actor's forward direction
const camera = (id, title, mm, aspect, view, tags, end = null) =>
	({ id, title, mm, aspect, view, tags, end });

export const cameras = [
	camera("hero", { en: "Hero Low Angle", ko: "히어로 로우 앵글", zh: "英雄仰拍" }, 24, scope, [2.85, .22, .9, -28], "wide power"),
	camera("street", { en: "Street Walk", ko: "거리 워킹", zh: "街头跟拍" }, 35, wide, [3.8, 1.2, .9, 25], "tracking walk", [3.45, 1.25, .95, 0]),
	camera("ots", { en: "Over-the-Shoulder", ko: "대화 오버숄더", zh: "过肩对话" }, 50, wide, [2, 1.48, 1.36, 14], "dialogue pair ots"),
	camera("portrait", { en: "Portrait Close-up", ko: "인물 클로즈업", zh: "人像特写" }, 85, "4:3", [1.87, 1.49, 1.45, -10], "face close up"),
	camera("dutch", { en: "Dutch Tilt Tension", ko: "더치 틸트 긴장감", zh: "倾斜构图" }, 28, scope, [2.65, .86, 1.1, -24, -17], "roll thriller"),
	camera("overhead", { en: "Top-Down Confrontation", ko: "탑뷰 대치", zh: "俯视对峙" }, 24, wide, [.01, 5.9, .7, 0], "group aerial overhead"),
	camera("chase", { en: "Handheld Chase", ko: "핸드헬드 추격", zh: "手持追逐" }, 24, wide, [2.3, .94, .95, 157], "tracking run action", [1.85, 1.29, 1, 182]),
	camera("whip", { en: "Whip-Pan Reveal", ko: "휩 팬 리빌", zh: "甩镜揭示" }, 35, wide, [3.1, 1.37, 1.05, -24], "pan action"),
	camera("wide", { en: "Establishing Wide", ko: "와이드 전경", zh: "全景建场" }, 18, scope, [5, 1.38, 1.1, 0], "group landscape"),
	camera("push-in", { en: "Dolly In", ko: "돌리 인", zh: "推近" }, 50, wide, [4.2, 1.45, 1.19, -10], "push drama", [1.65, 1.51, 1.45, -10]),
	camera("orbit", { en: "Quarter Orbit", ko: "90도 오빗", zh: "环绕 90°" }, 32, wide, [3.9, 1.25, .92, -45], "arc move", [3.9, 1.25, .92, 45]),
	camera("profile", { en: "Profile Study", ko: "측면 인물", zh: "侧面肖像" }, 65, "1:1", [2.75, 1.37, 1.28, -90], "side close"),
	camera("duet", { en: "Balanced Two-Shot", ko: "균형 잡힌 투샷", zh: "双人镜头" }, 40, scope, [5.05, 1.28, .86, 0], "duo group dialogue"),
	camera("rise", { en: "Crane Rise", ko: "크레인 상승", zh: "摇臂升起" }, 26, wide, [3.3, .48, .97, 0], "group high reveal", [3.9, 4.5, .75, 0]),
	camera("vertical", { en: "Vertical Full Body", ko: "세로 전신", zh: "竖屏全身" }, 40, "9:16", [3.46, 1.05, .87, -18], "portrait vertical"),
	camera("floor", { en: "Ground Rush", ko: "지면 질주", zh: "贴地推进" }, 20, scope, [3, .13, .72, 4], "low tracking action", [1.45, .18, .53, 4]),
];

export function aimed(pos, target, mm, aspect, rollDeg = 0) {
	const { fovDeg } = lensPresetResult(mm, { shotAspect: aspect });
	return { pos, ...aimAngles(pos, target), fovDeg, ...(rollDeg ? { rollDeg } : {}) };
}

const DEG = Math.PI / 180;
const eye = c => (standingHeight(c) ?? 1.65 * (c.scale ?? 1)) / 1.65;
const ground = c => c.y ?? 0;
const drop = c => (c.pose?.rootY ?? 0) / 100 * eye(c);

function frame(card, subjects, [distance, height, target, angle, roll], shift = 0) {
	const a = subjects[0] ?? { x: 0, z: 0 }, b = subjects[1];
	const shot = (pos, at) => aimed(pos, at, card.mm, card.aspect, roll);
	if (card.id === "ots" && b) {
		const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
		if (length > .2) {
			const x = dx / length, z = dz / length;
			// Step further past the shoulder when actors are close. Aim
			// between them to leave the far face on the opposite third.
			const offset = Math.min(.78, .42 + .3 / length) * eye(a);
			return shot({ x: a.x - x * .86 - z * offset, y: ground(a) + 1.44 * eye(a) + drop(a), z: a.z - z * .86 + x * offset },
				{ x: b.x + z * .17, y: ground(b) + 1.35 * eye(b) + drop(b), z: b.z - x * .17 });
		}
	}
	if (card.tags.includes("group") && subjects.length) {
		const mean = key => subjects.reduce((sum, c) => sum + (c[key] ?? 0), 0) / subjects.length;
		const x = mean("x"), z = mean("z"), y = mean("y");
		const radius = Math.max(...subjects.map(c => Math.hypot(c.x - x, c.z - z)));
		const stretch = Math.max(1, (radius + .6) / 1.8);
		return shot({ x, y: y + height * stretch, z: z + distance * stretch }, { x, y: y + target, z });
	}
	const k = eye(a), theta = ((a.rot ?? 0) + angle + shift) * DEG;
	const y = ground(a) + drop(a);
	return shot({ x: a.x + distance * k * Math.sin(theta), y: Math.max(.12, y + height * k), z: a.z + distance * k * Math.cos(theta) },
		{ x: a.x, y: y + target * k, z: a.z });
}

// A close wall in an alley can cover the entire frame. Rotate the two
// ends of a subject-relative move together until both see the subject.
// Leave the axis of a group or shoulder shot alone.
function cameraEnds(card, subjects, endSubjects, objects) {
	const ends = shift => [frame(card, subjects, card.view, shift), frame(card, endSubjects, card.end ?? card.view, shift)];
	const original = ends(0);
	if (!objects.length || card.tags.includes("group") || card.id === "ots") return original;
	const walls = objects.filter(o => !o.hidden && !o.parent && !o.attach && o.renderer === "cube").map(o => {
		const { minX, maxX, minZ, maxZ, baseY, topY } = objectFootprintBounds(o);
		return new Box3(new Vector3(minX, baseY, minZ), new Vector3(maxX, topY, maxZ)).expandByScalar(.05);
	});
	const clear = ({ pos, yaw, pitch }, i) => {
		const origin = new Vector3().copy(pos);
		const ray = new Ray(origin, new Vector3(-Math.sin(yaw), Math.tan(pitch), -Math.cos(yaw)).normalize());
		const distance = (i && card.end ? card.end : card.view)[0] * eye((i ? endSubjects : subjects)[0] ?? {}) / Math.cos(pitch);
		return !walls.some(box => {
			const hit = ray.intersectBox(box, new Vector3());
			return box.containsPoint(origin) || (hit && origin.distanceTo(hit) < distance - .15);
		});
	};
	if (original.every(clear)) return original;
	for (let offset = 15; offset <= 165; offset += 15) {
		for (const shift of [-offset, offset]) {
			const candidate = ends(shift);
			if (candidate.every(clear)) return candidate;
		}
	}
	return original;
}

// The camera is ordinary editable shot keys. Reapplying retires any old
// rail aim or gate shift that could otherwise change the new composition.
export function applyCamera(card, existing, subjects, endSubjects = subjects, objects = []) {
	const row = existing ?? createShot(card.title.en, 0, 71);
	const { startFrame, endFrame } = row;
	if (card.id === "duet") {
		subjects = subjects.slice(0, 2);
		endSubjects = endSubjects.slice(0, 2);
	}
	const [from, to] = cameraEnds(card, subjects, endSubjects, objects);
	const keys = [{ frame: startFrame, framing: from }];
	if (card.id === "whip" && endFrame > startFrame) {
		keys[0] = { ...keys[0], framing: { ...from, yaw: from.yaw + 70 * DEG }, ease: "easeIn" };
		if (endFrame - startFrame > 8) keys.push({ frame: startFrame + 8, framing: from });
	}
	if (endFrame > startFrame) keys.push({ frame: endFrame, framing: to });
	const handheld = card.id === "chase" ? { seed: seedFrom(row.id), ...HANDHELD_LEVELS.medium } : null;
	const targets = card.tags.includes("group") ? subjects : [card.id === "ots" ? subjects[1] ?? subjects[0] : subjects[0]];
	return { ...row, cameraKeys: normalizeStableItems(keys, "camera-key"), subjectIds: targets.filter(Boolean).map(c => c.id),
		camera: { ...row.camera, mode: "keys", aimTake: null, handheld }, optics: null };
}
