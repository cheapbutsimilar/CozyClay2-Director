import poses from "./poses.json" with { type: "json" };

const action = (id, group, title, prompt, tags = "") => ({
	id, group, title, tags, ...(poses[id] ? { pose: { id, label: title.en, prompt, ...poses[id] } } : {}),
});

export const actions = [
	action("guard", "combat", { en: "Combat Guard", ko: "방어 자세", zh: "防守姿势" }, "braced in a guard with both hands up", "fight"),
	action("dash", "move", { en: "Dash Start", ko: "출발 자세", zh: "起跑" }, "driving forward into a dash", "run chase"),
	action("draw", "combat", { en: "Sword Draw", ko: "발도 자세", zh: "拔剑姿势" }, "poised in a dramatic drawing gesture at the hip"),
	action("exhausted", "rest", { en: "Exhausted Sit", ko: "지쳐 주저앉기", zh: "疲惫坐下" }, "slumped on the ground, head down"),
	action("ambush", "combat", { en: "Corner Ambush", ko: "모퉁이 매복", zh: "转角埋伏" }, "crouching and peering around the corner", "sneak"),
	action("lean", "talk", { en: "Dialogue Lean", ko: "기대어 대화", zh: "俯身交谈" }, "leaning in, hands forward in conversation", "cafe"),
	{ ...action("standoff", "combat", { en: "2-Person Standoff", ko: "2인 대치", zh: "双人对峙" }, "facing off"), pair: ["guard", "recoil"] },
	action("sprint", "move", { en: "Sprint", ko: "전력 질주", zh: "冲刺" }, "caught mid-stride in a sprint", "run chase"),
	action("walk", "move", { en: "Street Walk", ko: "거리 걷기", zh: "街头漫步" }, "walking with an open stride"),
	action("kick", "move", { en: "Football Kick", ko: "공 차기", zh: "踢球" }, "following through on a football kick", "soccer"),
	action("listen", "talk", { en: "Listen In", ko: "귀 기울이기", zh: "倾听" }, "tilting the head with one hand raised to the ear", "dialogue"),
	action("point", "talk", { en: "Point Ahead", ko: "앞을 가리키기", zh: "指向前方" }, "pointing ahead with one arm extended"),
	action("wave", "talk", { en: "Wave Hello", ko: "손 흔들기", zh: "挥手" }, "waving a hand in greeting"),
	action("bow", "talk", { en: "Deep Bow", ko: "허리 숙여 인사", zh: "鞠躬" }, "bowing deeply from the waist"),
	action("sit", "rest", { en: "Chair Sit", ko: "의자에 앉기", zh: "坐椅" }, "sitting upright with hands near the knees"),
	action("rest", "rest", { en: "Lie Back", ko: "뒤로 눕기", zh: "仰卧" }, "lying on the back"),
	action("kneel", "rest", { en: "One Knee", ko: "한쪽 무릎 꿇기", zh: "单膝跪地" }, "down on one knee, looking up"),
	action("recoil", "combat", { en: "Startled Recoil", ko: "놀라서 물러서기", zh: "惊退" }, "recoiling with hands raised in surprise"),
	action("reach", "move", { en: "Reach Up", ko: "높이 손 뻗기", zh: "伸手向上" }, "stretching one hand overhead"),
	action("push", "move", { en: "Heavy Push", ko: "힘껏 밀기", zh: "用力推" }, "leaning forward into a heavy push"),
	action("brace", "combat", { en: "Hold Back", ko: "버티기", zh: "抵住" }, "bracing with both arms extended"),
];

export const poseById = id => actions.find(row => row.id === id)?.pose;
