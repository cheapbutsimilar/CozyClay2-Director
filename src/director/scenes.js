import { createSceneStage, NEW_CHARACTER_MODEL } from "../scenes.js";
import { createShotAuthoringDocument } from "../shot-authoring.js";
import { normalizeSceneObject } from "../scene-objects.js";
import { createShot } from "../cuts.js";
import { createBlocking } from "../blocking/blocking-model.js";
import { lookBody } from "../lowvis/studio/figure.js";
import { poseById } from "./actions.js";
import { aimed } from "./cameras.js";
import { lookFields } from "./looks.js";
import stride from "./stride.json" with { type: "json" };

const blue = "#67dcf4", red = "#ff7545", cream = "#ffe4bf", slate = "#41465b";
const actor = (subject, pose, x, z, rot, tint = cream) => ({ subject, pose: poseById(pose), x, z, rot, tint, model: NEW_CHARACTER_MODEL });
const vec = ([x, y, z]) => ({ x, y, z });
const cut = (name, mm, position, target, end, aim = target) => ({ name, mm, position, target, end, aim });
const block = (x, y, z, scaleX, scaleY, scaleZ, color, name = "Cube", renderer = "cube") =>
	({ x, y, z, scaleX, scaleY, scaleZ, color, name, renderer });
const strip = (...args) => {
	const prop = block(...args);
	return { ...prop, glow: { color: prop.color, intensity: 2, halo: .22 } };
};
const sides = f => [-1, 1].flatMap(f);
const skyline = () => Array.from({ length: 15 }, (_, i) =>
	block(i * 1.6 - 11, 0, -9 - i % 4, 1.35, 1.8 + (i * 13 % 7) * .59, 2, i % 2 ? "#485075" : "#2b334d"));
const stool = (x, z) => [
	block(x, 0, z, .1, .42, .1, slate, "Cylinder", "cylinder"),
	block(x, .42, z, .46, .06, .46, "#a35236", "Stool", "cylinder"),
];
const passage = (color, width = 2.45) => sides(s => [
	block(s * (width + .1), 0, -2, .2, 4, 12, slate),
	...[2, -1, -4, -7].flatMap(z => [
		block(s * (width - .15), 0, z, .32, 3.7, .42, "#252c3f"),
		strip(s * (width - .32), .25, z, .04, 2.7, .11, color),
	]),
]);

export const scenes = [
	{
		id: "alley", title: { en: "Alleyway Standoff", ko: "골목 대치", zh: "小巷对峙" }, look: "neon", aspect: "2.39:1", tags: "fight night cyberpunk",
		environment: "A narrow city alley lined with vertical neon signs and stacked freight crates",
		cast: [actor("Courier", "guard", -1.12, .35, 65, cream), actor("Stranger", "draw", 1.19, -.32, -62, blue)],
		cuts: [cut("Face off", 32, [.4, .74, 4.42], [0, .81, 0], [.06, .92, 3.84])],
		props: () => [
			...skyline(), ...sides(s => [
				block(s * 3.35, 0, -3.1, 1.5, 6, 10, "#33364a"),
				...[1.5, -1, -3, -5.6].flatMap((z, i) => [
					block(s * 2.55, 0, z, .27, 3 + i, .38, "#191b36"),
					strip(s * 2.4, .4, z, .065, 2.1 + i * .5, .16, s > 0 ? "#ff287c" : "#00eaff"),
				]),
				strip(s * 2.35, .14, -3, .07, .045, 10, "#ff624f"),
				block(s * 1.93, 0, -2.5, .86, .83, .86, "#88566b", "Crates"),
				block(s * 1.9, .83, -2.52, .68, .58, .68, "#5f647d"),
			]),
			block(-1.68, 0, 1.87, .85, .41, .7, "#414156"),
			...[0, 1, 2].map(i => strip(.35, 1.4 + i * .56, -7, 3, .09, .1, "#ff557c")),
		],
	},
	{
		id: "counter", title: { en: "Cafe Counter Two-Shot", ko: "카페 카운터 투샷", zh: "咖啡馆双人镜头" }, look: "cafe", aspect: "16:9", tags: "warm dialogue interior",
		environment: "A quiet cafe with a walnut counter, pendant lights and shelves of coffee tins",
		cast: [actor("Barista", "lean", -.48, -.61, 44, cream), actor("Visitor", "listen", .72, .6, -111, red)],
		cuts: [cut("Quiet exchange", 44, [-2.26, 1.55, 3.12], [.04, 1.19, 0])],
		props: () => [
			block(0, 0, 0, 3.5, .91, .54, "#744535", "Counter"), block(0, .91, 0, 3.7, .09, .68, "#cc9766"),
			block(0, 1, 0, .12, .16, .12, cream, "Cup", "cylinder"), ...stool(-1, .66),
			block(0, 0, -2.4, 8, 4, .2, "#4f6162"),
			...[1.1, 1.88].flatMap(y => [block(-.6, y, -2.13, 4, .06, .3, "#ab714f"),
				...Array.from({ length: 9 }, (_, i) => block(i * .39 - 2, y + .06, -2.15, .21, .18 + i % 3 * .06, .21, i % 2 ? cream : red, "Cylinder", "cylinder"))]),
			...sides(s => [strip(s * 1.27, 1.93, 0, .42, .23, .42, "#ffbd5a", "Pendant", "cylinder"), block(s * 1.27, 2.16, 0, .03, 1.2, .03, slate)]),
		],
	},
	{
		id: "roof", title: { en: "Rooftop Lookout", ko: "옥상 망루", zh: "屋顶瞭望" }, look: "gold", aspect: "2.39:1", tags: "skyline sunset silhouette",
		environment: "A high rooftop above a layered city skyline",
		cast: [actor("Scout", "kneel", -.9, .12, 134, blue), actor("Observer", "point", .85, -.5, -150, cream)],
		cuts: [cut("Across the skyline", 35, [-.65, .57, 4.9], [.04, .92, 0], [-.28, .78, 4.22])],
		props: () => [...skyline(), block(0, 0, -1.4, 9, .42, .22, slate, "Parapet"),
			block(-2.5, 0, -.45, 1, .8, 1, slate, "Vent"), block(2.55, 0, .14, .09, 3.5, .09, slate, "Antenna")],
	},
	{
		id: "hall", title: { en: "Corridor Ambush", ko: "복도 매복", zh: "走廊埋伏" }, look: "fluoro", aspect: "16:9", tags: "suspense interior",
		environment: "A long concrete service corridor with luminous panels and a blind corner",
		cast: [actor("Lookout", "ambush", -.97, .77, 125, red), actor("Guard", "walk", .5, -2.4, -14, cream)],
		cuts: [cut("Blind corner", 32, [.1, 1.16, 3.66], [-.08, .94, 0], [.5, 1.08, 3.35])],
		props: () => [...passage("#a7ffef"), block(-1.58, 0, -.05, 1.72, 3.2, .4, "#465559", "Partition"),
			...[1, -2, -5].map(z => strip(0, 2.8, z, 3.8, .08, .3, "#c8fff6"))],
	},
	{
		id: "pursuit", title: { en: "Chase Sequence", ko: "추격 시퀀스", zh: "追逐段落" }, look: "alert", aspect: "16:9", tags: "run sprint 3-cut tracking",
		environment: "An industrial tunnel lined with warning lights",
		cast: [actor("Runner", "sprint", -.48, -1, 0, cream), actor("Pursuer", "dash", .6, -2.46, 0, blue)],
		cuts: [cut("Break away", 25, [0, .54, 2], [0, .89, -1], [0, .7, 3.24], [0, .9, 0]),
			cut("Alongside", 20, [-2.9, 1.14, .86], [0, .98, .14], [-2.9, 1.18, 2.17], [0, .98, 1.39]),
			cut("In pursuit", 28, [.15, 1.46, -2.35], [.12, 1, 1.62], [.3, 1.19, -.87], [.1, .94, 3])],
		props: () => [...passage("#ff381b", 3.5), ...sides(s => [strip(s * 1.42, .01, 0, .08, .01, 14, "#ff9028")])],
	},
	{
		id: "arrival", title: { en: "Last Train", ko: "막차", zh: "末班车" }, look: "moon", aspect: "2.39:1", tags: "farewell station night trio",
		environment: "A railway platform beside the last train of the night",
		cast: [actor("Passenger", "wave", -1.16, .32, 66, red), actor("Friend", "reach", .83, -.78, -54), actor("Commuter", "walk", 1.85, -.95, -97, blue)],
		cuts: [cut("Farewell", 31, [-1.45, 1.21, 4.84], [.08, 1.02, 0])],
		props: () => [block(0, 0, -2.15, 12, 3, .55, "#425784", "Train"), strip(0, .65, -1.85, 12, .06, .05, red),
			...[-4, -2, 0, 2, 4].map(x => strip(x, 1.1, -1.84, 1.6, 1.1, .05, "#ffbf6a")),
			block(0, .01, -.23, 12, .01, .16, "#e89641"), block(-1.8, 0, .62, .46, .57, .24, red, "Suitcase")],
	},
	{
		id: "interview", title: { en: "Interrogation", ko: "심문실", zh: "审讯室" }, look: "noir", aspect: "4:3", tags: "dialogue noir mystery",
		environment: "A spare interview room with a steel table under one strip of light",
		cast: [actor("Witness", "sit", -.65, -.23, 76, cream), actor("Detective", "lean", .7, .02, -80, blue)],
		cuts: [cut("Under pressure", 39, [-.4, 1.32, 3.58], [0, .99, 0])],
		props: () => [...stool(-.65, -.23), block(0, .73, 0, .75, .08, 1.4, slate, "Table"),
			...sides(s => [block(0, 0, s * .55, .55, .73, .06, slate)]), strip(0, 1.93, -.3, 1.6, .06, .22, "#cedaff")],
	},
	{
		id: "ruins", title: { en: "Desert Crossing", ko: "사막 횡단", zh: "穿越沙漠" }, look: "sun", aspect: "16:9", tags: "ruins day trio",
		environment: "A stone colonnade in a desert valley",
		cast: [actor("Explorer", "walk", -.32, .54, 24, red), actor("Guide", "point", 1.24, -.57, -46, blue), actor("Traveller", "exhausted", -1.54, -.78, 50)],
		cuts: [cut("The far pass", 29, [1.2, 1.12, 4.17], [0, .97, -.28], [1.6, 2.6, 5.28])],
		props: () => sides(s => [0, -3, -6].flatMap(z => [
			block(s * 2.69, 0, z, 1, .36, 1, "#9a6b50"), block(s * 2.69, .36, z, .78, 3.8, .78, "#d4a173", "Pillar", "cylinder"),
			block(0, 3.81, z, 6.3, .5, .84, "#946752"),
		]).filter((_, i) => s > 0 || i % 3 !== 2)),
	},
];

function chaseTake(c) {
	// The stride was authored at the origin. bakeTake subtracts this placement
	// and playback adds the actor's own mark, once for each lane.
	return { schema: "cozyclay.take.v3", rig: c.model, placement: { position: [0, 0, 0], yaw: 0 },
		spec: { schema: "cozyclay.motion-spec.v1", label: "running through the tunnel", frames: 72, fps: 24, fix: { retime: false }, keys: stride } };
}

export function stageScene(template) {
	const { cast, aspect, cuts, environment, look } = template;
	const characters = cast.map((c, i) => ({ ...c, id: `cast-${i + 1}`, ...(template.id === "pursuit" ? { motionTake: chaseTake(c), scale: 1 / lookBody() } : {}) }));
	const objects = template.props().map((prop, i) => normalizeSceneObject({ ...prop, id: `set-${i + 1}` }));
	const length = 72 / cuts.length;
	const cameras = [];
	const shots = cuts.map(({ name, mm, position, target, end = position, aim = target }, i) => {
		const start = i * length, last = start + length - 1, cutCameraId = `cut-${i + 1}`;
		const framing = aimed(vec(position), vec(target), mm, aspect);
		cameras.push({ id: cutCameraId, name, ...framing });
		const keys = [{ frame: start, framing }, { frame: last, framing: aimed(vec(end), vec(aim), mm, aspect) }];
		return { ...createShot(name, start, last, keys), cutCameraId, subjectIds: characters.map(c => c.id) };
	});
	const stage = createSceneStage({ characters, figureBody: lookBody(), environment, shotAspect: aspect, ...lookFields(look), blocking: createBlocking({ cameras }) });
	return { stage, objects, shotDocument: createShotAuthoringDocument({ shots, frameCount: 72 }) };
}
